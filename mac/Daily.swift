import CoreFoundation
import Darwin
import Foundation
import UserNotifications

enum AppIdentity {
    static let name = (Bundle.main.object(forInfoDictionaryKey: "CFBundleDisplayName") as? String)
        ?? "Trùng sinh tôi điên cuồng học tập"
}

struct DailyReminder: Equatable {
    static let prefix = "vn.caduoi.orbit.task-due.v1."
    static let limit = 48
    static let maximumInput = 32_768
    private static let idCharacters = Set("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789._:-".utf8)
    private static let invalidIDs: Set<String> = ["__proto__", "constructor", "prototype"]
    fileprivate static let dateKey = "orbitDueAt"

    let id: String
    let at: TimeInterval
    let title: String
    let body: String
    var identifier: String { Self.prefix + id }

    static func select(_ rows: [Any], now: Date) -> [DailyReminder]? {
        guard rows.count <= maximumInput else { return nil }
        var candidates: [DailyReminder] = []
        let nowMS = now.timeIntervalSince1970 * 1000
        for item in rows {
            guard let row = item as? [String: Any], row.count == 4,
                  let id = row["id"] as? String, (1...180).contains(id.utf8.count),
                  id.utf8.allSatisfy(idCharacters.contains), !invalidIDs.contains(id),
                  let at = row["at"] as? NSNumber, CFGetTypeID(at) != CFBooleanGetTypeID(),
                  let title = row["title"] as? String, let body = row["body"] as? String else { return nil }
            let milliseconds = at.doubleValue
            guard milliseconds.isFinite, milliseconds.rounded() == milliseconds,
                  milliseconds >= 0, milliseconds <= 253_402_300_799_000 else { return nil }
            guard milliseconds > nowMS else { continue }
            let clipped = clip(title, to: 160).trimmingCharacters(in: .whitespacesAndNewlines)
            candidates.append(DailyReminder(id: id, at: milliseconds, title: clipped.isEmpty ? AppIdentity.name : clipped,
                                             body: clip(body, to: 400)))
        }
        candidates.sort { ($0.at, $0.id, $0.title, $0.body) < ($1.at, $1.id, $1.title, $1.body) }
        var ids = Set<String>()
        var selected: [DailyReminder] = []
        for item in candidates where ids.insert(item.id).inserted {
            selected.append(item)
            if selected.count == limit { break }
        }
        return selected
    }

    private static func clip(_ text: String, to limit: Int) -> String {
        String(String.UnicodeScalarView(text.unicodeScalars.prefix(limit)))
    }

    func request() -> UNNotificationRequest {
        let content = UNMutableNotificationContent()
        content.title = title
        content.body = body
        content.sound = .default
        content.userInfo = [Self.dateKey: at]
        let date = Date(timeIntervalSince1970: (at / 1000).rounded(.up))
        var utc = Calendar(identifier: .gregorian)
        utc.timeZone = TimeZone(secondsFromGMT: 0)!
        let components = utc.dateComponents([.calendar, .timeZone, .year, .month, .day, .hour, .minute, .second], from: date)
        let trigger = UNCalendarNotificationTrigger(dateMatching: components, repeats: false)
        return UNNotificationRequest(identifier: identifier, content: content, trigger: trigger)
    }

    static func changes(for desired: [DailyReminder], pending: [UNNotificationRequest]) -> (remove: [String], add: [DailyReminder]) {
        let owned = pending.filter { $0.identifier.hasPrefix(prefix) }
        let wanted = Set(desired.map(\.identifier))
        let remove = owned.map(\.identifier).filter { !wanted.contains($0) }.sorted()
        let byID = Dictionary(owned.map { ($0.identifier, $0) }, uniquingKeysWith: { first, _ in first })
        let add = desired.filter { item in
            guard let current = byID[item.identifier], current.trigger is UNCalendarNotificationTrigger else { return true }
            return (current.content.userInfo[dateKey] as? NSNumber)?.doubleValue != item.at ||
                current.content.title != item.title || current.content.body != item.body
        }
        return (remove, add)
    }
}

@MainActor
final class DailyReminderSync {
    typealias Reply = ([String: Any]) -> Void
    private let simulate: Bool
    private var simulatedRequests: [UNNotificationRequest] = []
    private var active = false
    private var next: ([DailyReminder], Reply)?

    init(simulate: Bool) { self.simulate = simulate }

    func enqueue(_ reminders: [DailyReminder], reply: @escaping Reply) {
        if active {
            let superseded = next?.1
            next = (reminders, reply)
            superseded?(["ok": false, "reason": "superseded"])
            return
        }
        active = true
        Task {
            var current = (reminders, reply)
            repeat {
                current.1(await sync(current.0))
                guard let queued = next else { break }
                next = nil
                current = queued
            } while true
            active = false
        }
    }

    private func sync(_ reminders: [DailyReminder]) async -> [String: Any] {
        let nowMS = Date().timeIntervalSince1970 * 1000
        let future = reminders.filter { $0.at > nowMS }
        if simulate {
            let changes = DailyReminder.changes(for: future, pending: simulatedRequests)
            let replaced = Set(changes.remove + changes.add.map(\.identifier))
            simulatedRequests.removeAll { replaced.contains($0.identifier) }
            simulatedRequests.append(contentsOf: changes.add.map { $0.request() })
            return ["ok": true, "scheduled": simulatedRequests.count, "permission": "granted", "simulated": true]
        }
        let center = UNUserNotificationCenter.current()
        let settings = await center.notificationSettings()
        let permission: String
        switch settings.authorizationStatus {
        case .authorized, .provisional: permission = "granted"
        case .notDetermined: permission = "default"
        default: permission = "denied"
        }
        let desired = permission == "granted" ? future : []
        let pending = await center.pendingNotificationRequests()
        let changes = DailyReminder.changes(for: desired, pending: pending)
        if !changes.remove.isEmpty { center.removePendingNotificationRequests(withIdentifiers: changes.remove) }
        var scheduled = desired.count - changes.add.count
        var failed = false
        for item in changes.add {
            let request = item.request()
            guard let trigger = request.trigger as? UNCalendarNotificationTrigger,
                  let fire = trigger.nextTriggerDate(), fire > Date() else {
                if pending.contains(where: { $0.identifier == item.identifier }) {
                    center.removePendingNotificationRequests(withIdentifiers: [item.identifier])
                }
                continue
            }
            do {
                try await center.add(request)
                scheduled += 1
            } catch {
                failed = true
                if pending.contains(where: { $0.identifier == item.identifier }) {
                    center.removePendingNotificationRequests(withIdentifiers: [item.identifier])
                }
            }
        }
        if failed { return ["ok": false, "reason": "schedule-failed"] }
        return ["ok": true, "scheduled": scheduled, "permission": permission]
    }
}

struct DailyBackup {
    static let prefix = "Orbit-Auto-Daily-v1-"
    static let maximumSize = 256 * 1024 * 1024
    private static let marker = "vn.caduoi.orbit.auto-backup-v1"
    private static let lists = ["projects", "tasks", "notes", "folders", "links", "sessions"]
    private static let keys = Set(lists + ["version", "timer", "settings"])
    private static let deniedKeys: Set<String> = ["__proto__", "constructor", "prototype", "password", "apikey", "api_key", "api-key",
                                                 "aiaccesscode", "accesstoken", "access_token", "access-token", "refreshtoken",
                                                 "refresh_token", "refresh-token", "authorization", "secret"]
    let root: URL
    var folder: URL { root.appendingPathComponent("Backups", isDirectory: true) }

    enum Failure: String, Error {
        case invalid = "invalid-backup"
        case tooLarge = "backup-too-large"
        case folder = "backup-folder"
        case write = "backup-write"
    }

    func prepareFolder() throws -> URL {
        let fd = try openFolder(create: true)
        close(fd)
        return folder
    }

    func save(_ json: String, now: Date = Date(), zone: TimeZone = .autoupdatingCurrent) throws -> [String: Any] {
        guard json.utf8.count <= Self.maximumSize else { throw Failure.tooLarge }
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = zone
        let today = day(now, calendar: calendar)
        let data = Data(json.utf8)
        guard let object = try? JSONSerialization.jsonObject(with: data) as? [String: Any], Self.keys == Set(object.keys),
              let version = object["version"] as? NSNumber, CFGetTypeID(version) != CFBooleanGetTypeID(), version.doubleValue == 1,
              object["settings"] is [String: Any], object["timer"] is NSNull || object["timer"] is [String: Any],
              Self.safeJSON(object) else { throw Failure.invalid }
        var hasRows = false
        for list in Self.lists {
            guard let rows = object[list] as? [[String: Any]], rows.allSatisfy({ !($0["id"] as? String ?? "").isEmpty })
            else { throw Failure.invalid }
            hasRows = hasRows || !rows.isEmpty
        }
        let nonempty = hasRows || (object["timer"] as? [String: Any])?.isEmpty == false
        let cutoff = day(calendar.date(byAdding: .day, value: -6, to: now) ?? now, calendar: calendar)
        if !nonempty {
            if let fd = try? openFolder(create: false) {
                defer { close(fd) }
                if let managed = try? existing(in: fd) { prune(managed, before: cutoff, in: fd) }
            }
            return ["ok": true, "status": "empty", "day": today]
        }
        let fd = try openFolder(create: true)
        defer { close(fd) }
        let managed = try existing(in: fd)
        let hasToday = managed.contains { $0.day == today }
        if !hasToday { try write(data, day: today, in: fd) }
        prune(managed, before: cutoff, in: fd)
        return ["ok": true, "status": hasToday ? "current" : "created", "day": today]
    }

    private static func safeJSON(_ value: Any, depth: Int = 0) -> Bool {
        if let object = value as? [String: Any] {
            guard depth < 32 else { return false }
            return object.allSatisfy { key, child in
                !deniedKeys.contains(key.lowercased()) && safeJSON(child, depth: depth + 1)
            }
        }
        if let children = value as? [Any] {
            return depth < 32 && children.allSatisfy { safeJSON($0, depth: depth + 1) }
        }
        return value is String || value is NSNull || (value as? NSNumber)?.doubleValue.isFinite == true
    }

    private func day(_ date: Date, calendar: Calendar) -> String {
        let parts = calendar.dateComponents([.year, .month, .day], from: date)
        return String(format: "%04d-%02d-%02d", parts.year ?? 0, parts.month ?? 0, parts.day ?? 0)
    }

    private func openFolder(create: Bool) throws -> Int32 {
        let base = open(root.path, O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC)
        guard base >= 0 else { throw Failure.folder }
        defer { close(base) }
        if create && mkdirat(base, "Backups", 0o700) != 0 && errno != EEXIST { throw Failure.folder }
        let fd = openat(base, "Backups", O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC)
        guard fd >= 0 else { throw Failure.folder }
        var info = stat()
        guard fstat(fd, &info) == 0, info.st_uid == getuid(), info.st_mode & 0o077 == 0 else {
            close(fd)
            throw Failure.folder
        }
        return fd
    }

    // A marker bound to the full filename identifies Orbit's own backup files.
    // Manual exports, renamed copies, symlinks, and incomplete writes are ignored.
    private func existing(in folder: Int32) throws -> [(name: String, day: String, inode: ino_t)] {
        let listing = fcntl(folder, F_DUPFD_CLOEXEC, 0)
        guard listing >= 0 else { throw Failure.folder }
        guard let stream = fdopendir(listing) else {
            close(listing)
            throw Failure.folder
        }
        defer { closedir(stream) }
        var entries: [(String, String, ino_t)] = []
        while true {
            errno = 0
            guard let entry = readdir(stream) else {
                if errno != 0 { throw Failure.folder }
                break
            }
            let size = Int(entry.pointee.d_namlen)
            guard size == Self.prefix.utf8.count + 10 + 1 + 36 + 5 else { continue }
            let name = withUnsafeBytes(of: &entry.pointee.d_name) { String(decoding: $0.prefix(size), as: UTF8.self) }
            guard name.hasPrefix(Self.prefix), name.hasSuffix(".json") else { continue }
            let tail = name.dropFirst(Self.prefix.count).dropLast(5)
            let day = String(tail.prefix(10))
            guard tail.dropFirst(10).first == "-", UUID(uuidString: String(tail.dropFirst(11))) != nil,
                  day.range(of: #"^[0-9]{4}-[0-9]{2}-[0-9]{2}$"#, options: .regularExpression) != nil else { continue }
            let fd = openat(folder, name, O_RDONLY | O_NONBLOCK | O_NOFOLLOW | O_CLOEXEC)
            guard fd >= 0 else { continue }
            if let inode = markedInode(fd, name: name) { entries.append((name, day, inode)) }
            close(fd)
        }
        return entries
    }

    private func markedInode(_ fd: Int32, name: String) -> ino_t? {
        var info = stat()
        guard fstat(fd, &info) == 0, info.st_mode & S_IFMT == S_IFREG, info.st_uid == getuid(),
              info.st_nlink == 1, info.st_size > 0, info.st_mode & 0o077 == 0 else { return nil }
        var mark = [UInt8](repeating: 0, count: name.utf8.count)
        let count = mark.withUnsafeMutableBytes { fgetxattr(fd, Self.marker, $0.baseAddress, $0.count, 0, 0) }
        return count == mark.count && mark.elementsEqual(name.utf8) ? info.st_ino : nil
    }

    private func write(_ data: Data, day: String, in folder: Int32) throws {
        let id = UUID().uuidString.lowercased()
        let final = "\(Self.prefix)\(day)-\(id).json"
        let temp = ".\(Self.prefix)\(id).pending"
        let fd = openat(folder, temp, O_WRONLY | O_CREAT | O_EXCL | O_NOFOLLOW | O_CLOEXEC, 0o600)
        guard fd >= 0 else { throw Failure.write }
        let file = FileHandle(fileDescriptor: fd, closeOnDealloc: true)
        defer { unlinkat(folder, temp, 0) }
        do {
            try file.write(contentsOf: data)
            let bytes = Array(final.utf8)
            let marked = bytes.withUnsafeBytes { fsetxattr(fd, Self.marker, $0.baseAddress, $0.count, 0, XATTR_CREATE) }
            guard marked == 0 else { throw Failure.write }
            try file.synchronize()
            guard renameatx_np(folder, temp, folder, final, UInt32(RENAME_EXCL)) == 0 else { throw Failure.write }
            _ = fsync(folder)
        } catch {
            throw Failure.write
        }
    }

    private func prune(_ entries: [(name: String, day: String, inode: ino_t)], before cutoff: String, in folder: Int32) {
        for entry in entries where entry.day < cutoff {
            var current = stat()
            guard fstatat(folder, entry.name, &current, AT_SYMLINK_NOFOLLOW) == 0,
                  current.st_ino == entry.inode, current.st_nlink == 1 else { continue }
            _ = unlinkat(folder, entry.name, 0)
        }
    }
}
