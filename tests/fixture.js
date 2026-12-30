async function sample(){
 const data=Vault.data,now=Date.now();
 if(!data.projects.length)data.projects=[
      { id: 'dsn', name: 'Công việc', color: '#72AAFF' },
      { id: 'learning', name: 'Học tập', color: '#62D6B1' },
      { id: 'personal', name: 'Cá nhân', color: '#FFAE77' }
    ];
 const xs=[['Duyệt bản dựng phim ngắn','dsn',0,'10:30',2,25],['Hoàn thiện bộ nhận diện Orbit','dsn',0,'14:00',1,50],['Học chuyển động trong Blender','learning',0,'16:30',1,45],['Đọc chương cuối “Vũ trụ”','personal',1,'20:00',1,30],['Phác thảo ý tưởng cho tuần tới','dsn',2,'',1,0],['Lên lịch quay','dsn',0,'',1,20],['Chuẩn bị tài liệu','learning',0,'',1,15],['Lập kế hoạch sáng nay','dsn',0,'',1,15],['Đặt lịch đi bảo tàng','personal',null,'',1,15]];
 data.tasks=xs.map(([title,project,day,time,priority,minutes],i)=>({id:'demo'+i,title,detail:'',project,date:day===null?'':addDay(dayKey(),day),time,priority,minutes,done:i>=5&&i<=7,doneAt:i>=5&&i<=7?now:null,created:now,updated:now,deleted:null,order:i,noteId:'',steps:i===1?['Logo','Màu sắc','Ứng dụng'].map((text,k)=>({id:'s'+k,text,done:k===0})):[]}));
 data.notes=['Ý tưởng cho phim ngắn','Bảng màu và chất liệu','Sách muốn đọc'].map((title,i)=>({id:'sample'+i,title,folder:'',pinned:!i,updated:now-i*86400000,created:now,text:['Cảnh đầu mở trên bề mặt một hành tinh băng.\n\nÁnh sáng lướt qua vành kim loại, để lộ mặt trăng phía xa.','Bạc lạnh, xám than và xanh băng.','Vũ trụ – Carl Sagan'][i],images:[],deleted:null}));
 data.sessions=[35,15,50,25,75,40,60].map((m,i)=>({id:'session'+i,taskId:'',title:'Tập trung tự do',seconds:m*60,started:now-(6-i)*86400000-m*60000,ended:now-(6-i)*86400000}));await Vault.save();render();
}
