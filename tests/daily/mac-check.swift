import Foundation
import UserNotifications

@main
struct DailyMacTests {
    static let at = 1_800_000_000_000.0
    static let now = Date(timeIntervalSince1970: at / 1000)
    static let zone = TimeZone(identifier: "Asia/Ho_Chi_Minh")!

    static func expect(_ condition: @autoclosure () -> Bool, _ message: String) {
        guard condition() else { fatalError(message) }
    }

    static func item(_ id: String, at: Double, title: String = "Việc thử", body: String = "Đến hạn") -> [String: Any] {
        ["id": id, "at": at, "title": title, "body": body]
    }

    static func checkSelection() {
        let many = (1...55).reversed().map { item("job-\($0)", at: at + Double($0 * 1000)) }
        let rows = many + [item("past", at: at - 1000), item("now", at: at),
                           item("job-1", at: at + 10_000, title: "duplicate"),
                           item("a-tie", at: at + 1000), item("z-tie", at: at + 1000)]
        let selected = DailyReminder.select(rows, now: now)!
        expect(selected.count == 48, "cap")
        expect(selected.prefix(4).map(\.id) == ["a-tie", "job-1", "z-tie", "job-2"], "time and ID order")
        expect(selected.last?.id == "job-46", "the soonest 48 unique tasks survive")
        expect(DailyReminder.select(rows.reversed(), now: now) == selected, "selection is order independent")
        expect(DailyReminder.select([item("a/b", at: at + 1000)], now: now) == nil, "invalid identifier")
        var invalid = item("a", at: at + 1000)
        invalid["at"] = true
        expect(DailyReminder.select([invalid], now: now) == nil, "boolean is not an epoch")
        expect(DailyReminder.select(Array(repeating: rows[0], count: DailyReminder.maximumInput + 1), now: now) == nil, "bounded input")
        let long = DailyReminder.select([item("test", at: at + 1000, title: "  ", body: String(repeating: "ế", count: 500))], now: now)![0]
        expect(long.title == "Trùng sinh tôi điên cuồng học tập" && long.body.unicodeScalars.count == 400, "bounded and nonblank content")
    }

    static func checkReconciliation() {
        let prior = DailyReminder.select([item("same", at: at + 50_000), item("edit", at: at + 60_000), item("remove", at: at + 70_000)], now: now)!
        let unrelated = UNNotificationRequest(identifier: "timer", content: UNMutableNotificationContent(), trigger: nil)
        let pending = prior.map { $0.request() } + [unrelated]
        let desired = DailyReminder.select([item("same", at: at + 50_000), item("edit", at: at + 90_000, title: "Đổi hạn"), item("add", at: at + 100_000)], now: now)!
        let changes = DailyReminder.changes(for: desired, pending: pending)
        expect(changes.remove == [DailyReminder.prefix + "remove"], "remove only stale task reminder")
        expect(changes.add.map(\.id) == ["edit", "add"], "replace changed and add new reminders")
        let disabled = DailyReminder.changes(for: [], pending: pending)
        expect(disabled.remove.count == 3 && disabled.add.isEmpty, "opt-out removes owned pending reminders only")
        let trigger = desired[1].request().trigger as? UNCalendarNotificationTrigger
        expect(trigger?.repeats == false && trigger?.dateComponents.timeZone?.secondsFromGMT() == 0, "one-shot absolute calendar trigger")
    }

    @MainActor static func checkQueue() async {
        let scheduler = DailyReminderSync(simulate: true)
        let future = Date().timeIntervalSince1970 * 1000 + 300_000
        let selected = DailyReminder.select([item("sim", at: future.rounded())], now: Date())!
        let replies: [String: [String: Any]] = await withCheckedContinuation { continuation in
            var values: [String: [String: Any]] = [:]
            func receive(_ name: String, _ reply: [String: Any]) {
                values[name] = reply
                if values.count == 3 { continuation.resume(returning: values) }
            }
            scheduler.enqueue(selected) { receive("first", $0) }
            scheduler.enqueue(selected) { receive("superseded", $0) }
            scheduler.enqueue([]) { receive("last", $0) }
        }
        expect(replies["first"]?["scheduled"] as? Int == 1, "first sync registered in isolated simulation")
        expect(replies["first"]?["simulated"] as? Bool == true, "simulation status")
        expect(replies["superseded"]?["reason"] as? String == "superseded", "queued work is bounded by the newest request")
        expect(replies["last"]?["scheduled"] as? Int == 0, "later cancellation wins")
    }

    static func snapshot(_ title: String?) throws -> String {
        let rows: [[String: Any]] = title.map { [["id": "synthetic", "title": $0]] } ?? []
        let data = try JSONSerialization.data(withJSONObject: ["version": 1, "projects": [], "tasks": rows, "notes": [],
                                                                "folders": [], "links": [], "sessions": [],
                                                                "timer": NSNull(), "settings": [:]], options: [.sortedKeys])
        return String(decoding: data, as: UTF8.self)
    }

    static func testRoot(_ name: String, under parent: URL) throws -> URL {
        let folder = parent.appendingPathComponent(name, isDirectory: true)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: false, attributes: [.posixPermissions: 0o700])
        return folder
    }

    static func checkBackups() throws {
        let fm = FileManager.default
        let temp = fm.temporaryDirectory.appendingPathComponent("orbit-daily-test-" + UUID().uuidString, isDirectory: true)
        try fm.createDirectory(at: temp, withIntermediateDirectories: false, attributes: [.posixPermissions: 0o700])
        defer { try? fm.removeItem(at: temp) }
        let clean = DailyBackup(root: temp)
        let empty = try snapshot(nil)
        let first = try snapshot("Mốc đầu")
        let later = try snapshot("Chỉnh sau")
        let format = ISO8601DateFormatter()
        let start = format.date(from: "2026-07-01T18:00:00Z")!
        let initial = try clean.save(empty, now: start, zone: zone)
        expect(initial["status"] as? String == "empty", "empty workspace does not use the day's slot")
        expect(!fm.fileExists(atPath: clean.folder.path), "empty workspace does not create a folder")
        do {
            _ = try clean.save("{}", now: start, zone: zone)
            fatalError("invalid structure was accepted")
        } catch DailyBackup.Failure.invalid {}
        do {
            let injected = empty.replacingOccurrences(of: "\"settings\":{}", with: "\"settings\":{\"accessToken\":\"fixture\"}")
            _ = try clean.save(injected, now: start, zone: zone)
            fatalError("credential fields were accepted")
        } catch DailyBackup.Failure.invalid {}
        let folder = try clean.prepareFolder()
        let folderMode = try fm.attributesOfItem(atPath: folder.path)[.posixPermissions] as? NSNumber
        expect(folderMode?.intValue == 0o700, "backup folder is private")
        let manual = folder.appendingPathComponent("Orbit-before-update.json")
        let similar = folder.appendingPathComponent(DailyBackup.prefix + "2026-07-02-00000000-0000-0000-0000-000000000001.json")
        let symlink = folder.appendingPathComponent(DailyBackup.prefix + "2026-06-01-00000000-0000-0000-0000-000000000001.json")
        try Data("manual".utf8).write(to: manual)
        try Data("resembles an automatic backup".utf8).write(to: similar)
        try fm.createSymbolicLink(at: symlink, withDestinationURL: manual)
        let one = try clean.save(first, now: start, zone: zone)
        expect(one["status"] as? String == "created" && one["day"] as? String == "2026-07-02", "first nonempty snapshot uses the local date")
        let auto = try fm.contentsOfDirectory(at: folder, includingPropertiesForKeys: nil).first {
            $0.lastPathComponent.hasPrefix(DailyBackup.prefix + "2026-07-02-") && $0.lastPathComponent != similar.lastPathComponent
        }!
        let mode = try fm.attributesOfItem(atPath: auto.path)[.posixPermissions] as? NSNumber
        expect(mode?.intValue == 0o600, "automatic backup is private")
        let sameDay = try DailyBackup(root: temp).save(later, now: start.addingTimeInterval(10), zone: zone)
        let saved = try String(contentsOf: auto, encoding: .utf8)
        expect(sameDay["status"] as? String == "current" && saved == first, "first snapshot survives a same-day retry and restart")
        for index in 1...8 { _ = try clean.save(later, now: start.addingTimeInterval(Double(index) * 86400), zone: zone) }
        let files = try fm.contentsOfDirectory(atPath: folder.path)
        expect(files.filter { $0 != manual.lastPathComponent && $0 != similar.lastPathComponent && $0 != symlink.lastPathComponent }.count == 7,
               "seven local dates retained and no temporary files left")
        expect(!files.contains(auto.lastPathComponent), "expired managed backup pruned")
        expect(files.contains(manual.lastPathComponent) && files.contains(similar.lastPathComponent) && files.contains(symlink.lastPathComponent),
               "manual files and symlinks survived cleanup")
        let manualText = try String(contentsOf: manual, encoding: .utf8)
        expect(manualText == "manual", "manual destination untouched")

        let redirected = try testRoot("redirected", under: temp)
        let destination = try testRoot("destination", under: temp)
        try fm.createSymbolicLink(at: redirected.appendingPathComponent("Backups"), withDestinationURL: destination)
        do {
            _ = try DailyBackup(root: redirected).save(first, now: start, zone: zone)
            fatalError("symlink folder was followed")
        } catch DailyBackup.Failure.folder {}
        let untouched = try fm.contentsOfDirectory(atPath: destination.path)
        expect(untouched.isEmpty, "symlink destination stayed empty")
    }

    static func main() async throws {
        checkSelection()
        checkReconciliation()
        await checkQueue()
        try checkBackups()
        print("Orbit macOS daily tests passed (selection, reconciliation, simulated queue, private backup retention).")
    }
}
