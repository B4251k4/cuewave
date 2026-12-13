using System;
using System.IO;
using System.Text;
using System.Drawing;
using System.Windows.Forms;
using System.Diagnostics;
using System.Threading;
using System.Net;
using System.Web.Script.Serialization;
using System.Collections.Generic;
using Microsoft.Win32;

static class App {
 internal const string Version="1.4.0-beta.10";
 internal const string ProductName="CueWave", DisplayName="CueWave Beta", Edition="full";
 internal const int DefaultPort=3080;

 internal static readonly string InstallRoot=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Programs",ProductName);
 internal static readonly string LegacyData=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),ProductName);
 internal static readonly string DefaultData=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),".cuewave");
 internal static readonly string EventName="Local\\"+ProductName+".Tray.Stop."+Environment.UserName;
 internal static readonly string OpenEventName="Local\\"+ProductName+".Tray.Open."+Environment.UserName;
 internal static readonly string MutexName="Local\\"+ProductName+".Tray."+Environment.UserName;
 internal static readonly string[] LanguageCodes={"hu","en","de","es","pt","fr"};
 internal static readonly string[] LanguageNames={"Magyar","English","Deutsch","Español","Português (Brasil)","Français"};
 internal static string Language(string data){try{var value=new JavaScriptSerializer().Deserialize<Dictionary<string,object>>(File.ReadAllText(Path.Combine(data,"ui.json")));string code=value.ContainsKey("language")?value["language"] as string:null;return Array.IndexOf(LanguageCodes,code)>=0?code:"hu";}catch{return "hu";}}
 internal static void SaveLanguage(string data,string language){
  string file=Path.Combine(data,"ui.json");var serializer=new JavaScriptSerializer();Dictionary<string,object> value=new Dictionary<string,object>();
  if(File.Exists(file)){try{value=serializer.Deserialize<Dictionary<string,object>>(File.ReadAllText(file));}catch{if(!File.Exists(file+".bak"))throw;value=serializer.Deserialize<Dictionary<string,object>>(File.ReadAllText(file+".bak"));File.Copy(file,file+".corrupt-"+Guid.NewGuid().ToString("N"));}}
  else if(File.Exists(file+".bak"))value=serializer.Deserialize<Dictionary<string,object>>(File.ReadAllText(file+".bak"));
  if(value==null)throw new IOException("Invalid CueWave settings");value["language"]=Array.IndexOf(LanguageCodes,language)>=0?language:"hu";byte[] bytes=Encoding.UTF8.GetBytes(serializer.Serialize(value));string temp=file+"."+Guid.NewGuid().ToString("N")+".tmp";
  using(var output=new FileStream(temp,FileMode.CreateNew,FileAccess.Write,FileShare.None)){output.Write(bytes,0,bytes.Length);output.Flush(true);}
  if(File.Exists(file))File.Replace(temp,file,null);else File.Move(temp,file);File.Copy(file,file+".bak",true);
 }
 // Magyar forrásszöveg -> angol -> (Translations.cs) a kért nyelv; hiányzó fordításnál angol.
 internal static string Translate(string text,string language){
  if(language==null||language=="hu")return text;string english;if(!EnglishText.TryGetValue(text,out english))english=text;if(language=="en")return english;
  Dictionary<string,string> table;string local;return Translations.Tables.TryGetValue(language,out table)&&table.TryGetValue(english,out local)?local:english;
 }
 static readonly Dictionary<string,string> EnglishText=new Dictionary<string,string>{
  {"Kezelőfelület megnyitása","Open dashboard"},{"Szerver indítása","Start server"},{"Szerver leállítása","Stop server"},{"Szerver újraindítása","Restart server"},{"Indítás a Windowszal","Start with Windows"},{"Adatmappa és napló","Data folder and log"},{"Kilépés és szerver leállítása","Exit and stop server"},
  {"Asztali parancsikon létrehozása","Create a desktop shortcut"},{"A futó példány beállításainak átvétele, ha az új adatmappa üres","Import existing settings if the new data folder is empty"},{"CueWave indítása a telepítés után","Launch CueWave after installation"},{"Telepítés","Install"},{"Bezárás","Close"},
  {"A szerver leállítása és a program telepítése…","Stopping the server and installing CueWave…"},{"Szerver indítása…","Starting server…"},{"Telepítés kész. A beállítások az alkalmazás frissítésekor is megmaradnak.","Installation complete. Your settings are preserved during updates."},{"A telepítés nem fejeződött be.","Installation did not complete."},
  {"Hiányzik a beépített futtatókörnyezet vagy a szerver. Telepítsd újra a teljes Windows-csomagot.","The bundled runtime or server is missing. Reinstall the complete Windows package."},{"Automatikus indítás","Start with Windows"},{"CueWave indítás","Starting CueWave"},{"CueWave telepítő","CueWave installer"},
  {"A korábbi CueWave folyamat még fut. Zárd be az alkalmazást a tálcaikon menüjéből, és próbáld újra.","An earlier CueWave process is still running. Exit the app from its tray menu and try again."},
  {"Frissítések keresése","Check for updates"},{"Új CueWave-verzió érhető el","A new CueWave version is available"},{"Kattints ide a részletekhez és a frissítéshez: ","Click here for details and to update: "},{"CueWave frissítve","CueWave updated"},{"Telepített verzió: ","Installed version: "},
  {"Szerver fut","Server running"},{"Szerver leállítva","Server stopped"},{"szerver fut","server running"},{"szerver leállítva","server stopped"},{"A zenéd is a műsor része.","Your music is part of the show."},{"Beépített futtatókörnyezet, tálcaikon és helyi OBS-overlay.","Bundled runtime, tray icon and local OBS overlay."},{"Telepítési hely: ","Install location: "},{"Telepítő","Installer"},{"Nyelv","Language"},
  {"Eltávolítod a CueWave alkalmazást?\nA személyes beállítások és a Spotify-csatlakozás az adatmappában megmaradnak.","Uninstall CueWave?\nYour personal settings and Spotify connection will remain in the data folder."},{"CueWave eltávolítása","Uninstall CueWave"},{"A CueWave frissítése nem sikerült.","The CueWave update could not be installed."},{"Töltsd le kézzel a telepítőt: ","Download the installer manually: "},{"CueWave frissítés","CueWave update"},{"Eltérő Windows-adatnézet. Indítsd a telepítőt a Windows Intézőből.","Different Windows data view. Launch this installer from File Explorer."}
 };
 [STAThread] static int Main(string[] args){
  try{
   if(args.Length>1&&args[0]=="--cleanup"){
    string target=Path.GetFullPath(args[1]);if(!string.Equals(target.TrimEnd('\\'),InstallRoot.TrimEnd('\\'),StringComparison.OrdinalIgnoreCase))return 2;
    int pid;if(args.Length>2&&int.TryParse(args[2],out pid)){try{Process.GetProcessById(pid).WaitForExit(10000);}catch{}}
    for(int i=0;i<20;i++){try{if(Directory.Exists(target))Directory.Delete(target,true);return 0;}catch{Thread.Sleep(500);}}return 3;
   }
   if(args.Length>0&&args[0]=="--self-test"){
    string root=AppDomain.CurrentDomain.BaseDirectory;bool app=File.Exists(Path.Combine(root,"app","server.mjs")),runtime=File.Exists(Path.Combine(root,"runtime","node.exe"));
    File.WriteAllText(Path.Combine(root,"self-test.json"),"{\"version\":\""+Version+"\",\"app\":"+app.ToString().ToLowerInvariant()+",\"runtime\":"+runtime.ToString().ToLowerInvariant()+"}");return app&&runtime?0:2;
   }
   ConfigureArguments(args);bool created;using(var mutex=new Mutex(false,MutexName,out created)){
    bool acquired=false;try{try{acquired=mutex.WaitOne(0);}catch(AbandonedMutexException){acquired=true;}
     if(!acquired||(!created&&Running())){try{using(var e=EventWaitHandle.OpenExisting(OpenEventName))e.Set();}catch{}return 0;}
     Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);Application.Run(new TrayContext(args));return 0;
    }finally{if(acquired)mutex.ReleaseMutex();}
   }
  }catch(Exception e){MessageBox.Show(e.Message,"CueWave",MessageBoxButtons.OK,MessageBoxIcon.Error);return 1;}
 }
 internal static int? explicitPort;
 internal static string CurrentData=DefaultData;
 internal static string ResolveData(string value){return string.IsNullOrWhiteSpace(value)||string.Equals(Path.GetFullPath(value),LegacyData,StringComparison.OrdinalIgnoreCase)?DefaultData:Path.GetFullPath(value);}
 internal static void ConfigureArguments(string[] args){for(int i=0;i<args.Length-1;i++)if(args[i]=="--port"){int value;if(!int.TryParse(args[++i],out value)||value<1||value>65535)throw new ArgumentException("Invalid CueWave port");explicitPort=value;}}
 internal static int Port {get{int value;return explicitPort??(int.TryParse(Environment.GetEnvironmentVariable("PORT"),out value)&&value>0&&value<=65535?value:DefaultPort);}}
 internal static string StartupCommand(string executable,string data){return "\""+Path.GetFullPath(executable)+"\" --quiet --data-dir \""+Path.GetFullPath(data)+"\" --port "+Port;}
 internal static Dictionary<string,object> Request(string route,string body=null){
  var request=(HttpWebRequest)WebRequest.Create("http://127.0.0.1:"+Port+route);request.Timeout=1200;request.ReadWriteTimeout=1200;request.Proxy=null;
  if(body!=null){request.Method="POST";request.ContentType="application/json";request.Headers["Origin"]="http://127.0.0.1:"+Port;byte[] bytes=Encoding.UTF8.GetBytes(body);request.ContentLength=bytes.Length;using(var output=request.GetRequestStream())output.Write(bytes,0,bytes.Length);}
  using(var response=request.GetResponse())using(var reader=new StreamReader(response.GetResponseStream()))return new JavaScriptSerializer().Deserialize<Dictionary<string,object>>(reader.ReadToEnd());
 }
 internal static bool IsProduct(object value){return (string)value=="cuewave";}
 internal static bool Running(){try{var state=Request("/api/desktop");return IsProduct(state["product"])&&(state.ContainsKey("edition")?(string)state["edition"]==Edition:Edition=="full");}catch{return false;}}
 internal static void StopServer(){try{if(Running())Request("/api/shutdown","{\"confirm\":true}");}catch{}}
 internal static void StopTray(){try{using(var e=EventWaitHandle.OpenExisting(EventName))e.Set();}catch{}}
 internal static void WaitForInstalledExit(){
  foreach(string name in new[]{ProductName,"node","CueWave-Media"})foreach(var process in Process.GetProcessesByName(name))using(process){
   string file;try{file=process.MainModule.FileName;}catch{continue;}
   if(!file.StartsWith(InstallRoot+Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase))continue;
   if(!process.WaitForExit(8000))throw new IOException("A korábbi CueWave folyamat még fut. Zárd be az alkalmazást a tálcaikon menüjéből, és próbáld újra.");
  }
 }
 internal static void SetAutorun(bool enabled){using(var key=Registry.CurrentUser.CreateSubKey("Software\\Microsoft\\Windows\\CurrentVersion\\Run")){if(enabled)key.SetValue(ProductName,StartupCommand(Application.ExecutablePath,CurrentData));else key.DeleteValue(ProductName,false);}}
 internal static void DurableJson(string file,string json){
  string temp=file+"."+Guid.NewGuid().ToString("N")+".tmp";byte[] bytes=Encoding.UTF8.GetBytes(json);
  using(var output=new FileStream(temp,FileMode.CreateNew,FileAccess.Write,FileShare.None)){output.Write(bytes,0,bytes.Length);output.Flush(true);}
  if(File.Exists(file))File.Replace(temp,file,null);else File.Move(temp,file);File.Copy(file,file+".bak",true);
 }
 internal static void MigrateData(string source,string target){
  string[] names={"overlay-key.json","overlay-address.json","spotify.json","spotify-client.json","obs.json","ui.json","settings.json","profiles.json","browser-pairing.json","checkpoint.json"};
  string fromRoot=Path.GetFullPath(source),user=Environment.GetFolderPath(Environment.SpecialFolder.UserProfile).TrimEnd('\\')+"\\";
  if(!fromRoot.StartsWith(user,StringComparison.OrdinalIgnoreCase)||fromRoot.StartsWith("\\\\"))return;
  string journal=Path.Combine(target,"native-migration.json");var serializer=new JavaScriptSerializer{MaxJsonLength=100000000};Dictionary<string,string> files;
  if(File.Exists(journal)||File.Exists(journal+".bak")){
   try{files=serializer.Deserialize<Dictionary<string,string>>(File.ReadAllText(journal));}catch{files=serializer.Deserialize<Dictionary<string,string>>(File.ReadAllText(journal+".bak"));}
   if(files.ContainsKey("complete"))return;
  }else{
   foreach(string name in names)if(File.Exists(Path.Combine(target,name))||File.Exists(Path.Combine(target,name+".bak")))return;
   files=new Dictionary<string,string>();
   foreach(string name in names){string from=Path.Combine(fromRoot,name);if(File.Exists(from)){if(new FileInfo(from).Length>30000000)throw new IOException("CueWave migration file too large");string json=File.ReadAllText(from);serializer.DeserializeObject(json);files[name]=json;}}
   if(files.Count==0)return;Directory.CreateDirectory(target);DurableJson(journal,serializer.Serialize(files));
  }
  foreach(var item in files){if(Array.IndexOf(names,item.Key)<0)throw new IOException("Invalid CueWave migration");DurableJson(Path.Combine(target,item.Key),item.Value);}
  DurableJson(journal,"{\"complete\":\"true\"}");
 }
}

class TrayContext:ApplicationContext {
 readonly NotifyIcon icon;
 readonly ToolStripMenuItem state,start,stop,autorun;
 readonly System.Windows.Forms.Timer timer;
 readonly EventWaitHandle stopEvent;
 readonly RegisteredWaitHandle registered;
 readonly EventWaitHandle openEvent;
 readonly RegisteredWaitHandle openRegistered;
 readonly string root,data,server,node;
 readonly object logLock=new object();
 Process owned;bool closing=false;int ticks=0;string notifiedUpdate="";string balloonTarget="/";
 string menuLanguage;
 public TrayContext(string[] args){
  root=AppDomain.CurrentDomain.BaseDirectory;
  data=App.ResolveData(Environment.GetEnvironmentVariable("CUEWAVE_DATA"));
  for(int i=0;i<args.Length-1;i++)if(args[i]=="--data-dir")data=App.ResolveData(args[++i]);
  data=Path.GetFullPath(data);App.CurrentData=data;Directory.CreateDirectory(data);if(string.Equals(data,App.DefaultData,StringComparison.OrdinalIgnoreCase))App.MigrateData(App.LegacyData,data);
  server=File.Exists(Path.Combine(root,"app","server.mjs"))?Path.Combine(root,"app","server.mjs"):Path.GetFullPath(Path.Combine(root,"..","server.mjs"));
  node=File.Exists(Path.Combine(root,"runtime","node.exe"))?Path.Combine(root,"runtime","node.exe"):Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),"nodejs","node.exe");
  icon=new NotifyIcon {Text=App.DisplayName+" "+App.Version,Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath),Visible=true};
  var menu=new ContextMenuStrip();state=new ToolStripMenuItem(App.DisplayName) {Enabled=false};menu.Items.Add(state);menu.Items.Add(new ToolStripSeparator());
  menu.Items.Add("Kezelőfelület megnyitása",null,(s,e)=>Open());
  start=new ToolStripMenuItem("Szerver indítása",null,(s,e)=>StartServer());menu.Items.Add(start);
  stop=new ToolStripMenuItem("Szerver leállítása",null,(s,e)=>{App.StopServer();Refresh();});menu.Items.Add(stop);
  menu.Items.Add("Szerver újraindítása",null,(s,e)=>{App.StopServer();Thread.Sleep(400);StartServer();});
  menu.Items.Add(new ToolStripSeparator());
  autorun=new ToolStripMenuItem("Indítás a Windowszal"){CheckOnClick=true};using(var key=Registry.CurrentUser.OpenSubKey("Software\\Microsoft\\Windows\\CurrentVersion\\Run"))autorun.Checked=key!=null&&key.GetValue(App.ProductName)!=null;
  if(autorun.Checked)App.SetAutorun(true);
  autorun.CheckedChanged+=(s,e)=>{try{App.SetAutorun(autorun.Checked);}catch(Exception error){MessageBox.Show(error.Message,App.Translate("Automatikus indítás",App.Language(data)));}};menu.Items.Add(autorun);
  menu.Items.Add("Adatmappa és napló",null,(s,e)=>Process.Start(new ProcessStartInfo(data){UseShellExecute=true}));
  menu.Items.Add("Frissítések keresése",null,(s,e)=>Open("/#updates"));
  icon.BalloonTipClicked+=(s,e)=>Open(balloonTarget);
  menu.Items.Add(new ToolStripSeparator());menu.Items.Add("Kilépés és szerver leállítása",null,(s,e)=>ExitThread());
  icon.ContextMenuStrip=menu;icon.DoubleClick+=(s,e)=>Open();
  stopEvent=new EventWaitHandle(false,EventResetMode.AutoReset,App.EventName);
  var dispatch=new Control();dispatch.CreateControl();registered=ThreadPool.RegisterWaitForSingleObject(stopEvent,(s,t)=>{try{dispatch.BeginInvoke((Action)(()=>ExitThread()));}catch{}},null,-1,false);
  openEvent=new EventWaitHandle(false,EventResetMode.AutoReset,App.OpenEventName);openRegistered=ThreadPool.RegisterWaitForSingleObject(openEvent,(s,t)=>{try{dispatch.BeginInvoke((Action)(()=>Open()));}catch{}},null,-1,false);
  timer=new System.Windows.Forms.Timer {Interval=2000};timer.Tick+=(s,e)=>Refresh();timer.Start();
  StartServer();
  if(Array.IndexOf(args,"--updated")>=0){string en=App.Language(data);balloonTarget="/#updates";icon.ShowBalloonTip(8000,App.Translate("CueWave frissítve",en),App.Translate("Telepített verzió: ",en)+App.Version,ToolTipIcon.Info);}
  if(Array.IndexOf(args,"--quiet")<0){var launch=new System.Windows.Forms.Timer{Interval=900};launch.Tick+=(s,e)=>{launch.Stop();launch.Dispose();Open();};launch.Start();}
 }
 void Log(string line){if(line==null)return;try{lock(logLock){string file=Path.Combine(data,"server.log");if(File.Exists(file)&&new FileInfo(file).Length>1000000)File.WriteAllText(file,"");File.AppendAllText(file,DateTime.Now.ToString("s")+" "+line+Environment.NewLine);}}catch{}}
 void Open(){Open("/");}
 void Open(string route){if(!App.Running())StartServer();for(int i=0;i<25&&!App.Running();i++)Thread.Sleep(100);try{Process.Start(new ProcessStartInfo("http://127.0.0.1:"+App.Port+route){UseShellExecute=true});}catch{}}
 // 30 másodpercenként: ha a szerver új verziót talált, verziónként egyszer buborékértesítés.
 void CheckUpdateNotice(){
  try{
   var d=App.Request("/api/desktop");object value;string version=d.TryGetValue("updateVersion",out value)?value as string:null;
   if(string.IsNullOrEmpty(version)||version==notifiedUpdate)return;notifiedUpdate=version;
   string en=App.Language(data);balloonTarget="/#updates";
   icon.ShowBalloonTip(15000,App.Translate("Új CueWave-verzió érhető el",en),App.Translate("Kattints ide a részletekhez és a frissítéshez: ",en)+version,ToolTipIcon.Info);
  }catch{}
 }
 void StartServer(){
  if(App.Running()){Refresh();return;}if(owned!=null&&!owned.HasExited)return;
  if(!File.Exists(node)||!File.Exists(server)){MessageBox.Show(App.Translate("Hiányzik a beépített futtatókörnyezet vagy a szerver. Telepítsd újra a teljes Windows-csomagot.",App.Language(data)),"CueWave");return;}
  try{
   var info=new ProcessStartInfo(node,"\""+server+"\""){WorkingDirectory=Path.GetDirectoryName(server),UseShellExecute=false,CreateNoWindow=true,WindowStyle=ProcessWindowStyle.Hidden,RedirectStandardOutput=true,RedirectStandardError=true};
   info.EnvironmentVariables["CUEWAVE_DATA"]=data;info.EnvironmentVariables["CUEWAVE_DESKTOP"]="1";info.EnvironmentVariables["PORT"]=App.Port.ToString();
   owned=new Process{StartInfo=info};owned.OutputDataReceived+=(s,e)=>Log(e.Data);owned.ErrorDataReceived+=(s,e)=>Log(e.Data);owned.Start();owned.BeginOutputReadLine();owned.BeginErrorReadLine();state.Text=App.Translate("Szerver indítása…",App.Language(data));
  }catch(Exception e){MessageBox.Show(e.Message,App.Translate("CueWave indítás",App.Language(data)));}
 }
 void Refresh(){if(closing)return;bool running=App.Running();string english=App.Language(data);if(menuLanguage!=english){foreach(ToolStripItem item in icon.ContextMenuStrip.Items){if(item==state||item is ToolStripSeparator)continue;if(item.Tag==null)item.Tag=item.Text;item.Text=App.Translate((string)item.Tag,english);}menuLanguage=english;}state.Text=running?"● "+App.Translate("Szerver fut",english)+" · "+App.Port:"○ "+App.Translate("Szerver leállítva",english);icon.Text=App.DisplayName+" · "+App.Translate(running?"szerver fut":"szerver leállítva",english);start.Enabled=!running;stop.Enabled=running;if(running&&++ticks%15==0)CheckUpdateNotice();}
 protected override void ExitThreadCore(){
  if(closing)return;closing=true;timer.Stop();registered.Unregister(null);openRegistered.Unregister(null);openEvent.Dispose();App.StopServer();
  if(owned!=null){try{if(!owned.WaitForExit(2500))owned.Kill();}catch{}}
  icon.Visible=false;icon.Dispose();stopEvent.Dispose();base.ExitThreadCore();
 }
}
