using System;
using System.IO;
using System.Text;
using System.Linq;
using System.Collections.Generic;
using System.Diagnostics;
using System.Security.Cryptography;
using System.Threading;
using System.Web.Script.Serialization;
using Windows.Foundation;
using Windows.Media.Control;
using Windows.Storage.Streams;

class MediaBridge {
 static readonly JavaScriptSerializer Json=new JavaScriptSerializer { MaxJsonLength=30000000 };
 static readonly Dictionary<string,string> Covers=new Dictionary<string,string>();
 static T Wait<T>(IAsyncOperation<T> op){
  var timer=Stopwatch.StartNew();
  while(op.Status==AsyncStatus.Started){if(timer.ElapsedMilliseconds>3500){op.Cancel();throw new TimeoutException("Windows media timeout");}Thread.Sleep(10);}
  if(op.Status!=AsyncStatus.Completed)throw new InvalidOperationException("Windows media read failed");return op.GetResults();
 }
 static long Now(){return DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();}
 static string Hash(string text){using(var sha=SHA256.Create())return BitConverter.ToString(sha.ComputeHash(Encoding.UTF8.GetBytes(text))).Replace("-","").ToLowerInvariant();}
 static string Cover(GlobalSystemMediaTransportControlsSessionMediaProperties p,string identity){
  string result;if(Covers.TryGetValue(identity,out result))return result;
  result="";
  try {if(p.Thumbnail!=null)using(var stream=Wait(p.Thumbnail.OpenReadAsync())){
   if(stream.Size>0&&stream.Size<=2000000)using(var reader=new DataReader(stream.GetInputStreamAt(0))){
    Wait<uint>(reader.LoadAsync((uint)stream.Size));var bytes=new byte[stream.Size];reader.ReadBytes(bytes);
    string mime=stream.ContentType;if(mime!="image/jpeg"&&mime!="image/webp"&&mime!="image/png")mime="image/png";
    result="data:"+mime+";base64,"+Convert.ToBase64String(bytes);
   }
  }}catch{}
  if(Covers.Count>30)Covers.Clear();Covers[identity]=result;return result;
 }
 static void Write(string file,object value){
  string temp=file+".tmp";File.WriteAllText(temp,Json.Serialize(value),new UTF8Encoding(false));
  if(File.Exists(file))File.Replace(temp,file,null);else File.Move(temp,file);
 }
 static void Main(string[] args){
  string file=null;int parent=0;bool once=args.Contains("--once");
  for(int i=0;i<args.Length-1;i++){if(args[i]=="--output")file=Path.GetFullPath(args[++i]);else if(args[i]=="--parent")int.TryParse(args[++i],out parent);}
  if(file==null)return;Directory.CreateDirectory(Path.GetDirectoryName(file));
  // A session managert egyszer kérjük le, nem másodpercenként újra (drága WinRT-hívás);
  // hiba esetén eldobjuk, és a következő körben újrakérjük.
  GlobalSystemMediaTransportControlsSessionManager manager=null;
  do{
   if(parent>0){try{if(Process.GetProcessById(parent).HasExited)return;}catch{return;}}
   try{
    if(manager==null)manager=Wait(GlobalSystemMediaTransportControlsSessionManager.RequestAsync());
    var current=manager.GetCurrentSession();string currentApp=current==null?"":current.SourceAppUserModelId;
    var sessions=new List<object>();
    foreach(var session in manager.GetSessions().Take(10))try{
     var p=Wait(session.TryGetMediaPropertiesAsync());if(string.IsNullOrWhiteSpace(p.Title))continue;
     string app=session.SourceAppUserModelId,identity=app+"|"+p.Title+"|"+p.Artist+"|"+p.AlbumTitle;
     var info=session.GetPlaybackInfo();var timeline=session.GetTimelineProperties();bool playing=info.PlaybackStatus==GlobalSystemMediaTransportControlsSessionPlaybackStatus.Playing;
     double duration=Math.Max(0,(timeline.EndTime-timeline.StartTime).TotalMilliseconds),position=Math.Max(0,(timeline.Position-timeline.StartTime).TotalMilliseconds);
     if(playing){double elapsed=(DateTimeOffset.UtcNow-timeline.LastUpdatedTime).TotalMilliseconds;if(elapsed>=0&&elapsed<86400000)position+=elapsed;}
     if(duration>0)position=Math.Min(position,duration);
     sessions.Add(new {appId=app,id="windows-"+Hash(identity),title=p.Title,artist=p.Artist,album=p.AlbumTitle,cover=Cover(p,identity),duration=(long)duration,position=(long)position,playing=playing,at=Now(),current=app==currentApp});
    }catch{}
    Write(file,new {version=1,at=Now(),ok=true,sessions=sessions,message=sessions.Count>0?"Windows media connected":"No registered media session"});
   }catch(Exception e){manager=null;try{Write(file,new {version=1,at=Now(),ok=false,sessions=new object[0],message=e.Message});}catch{}}
   if(!once)Thread.Sleep(1000);
  }while(!once);
 }
}
