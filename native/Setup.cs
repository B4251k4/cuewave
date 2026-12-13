using System;
using System.IO;
using System.Text;
using System.IO.Compression;
using System.Reflection;
using System.Diagnostics;
using System.Drawing;
using System.Windows.Forms;
using System.Threading;
using Microsoft.Win32;

class Setup:Form {
 bool installed=false,quiet=false,english=false,update=false;
 readonly ComboBox language=new ComboBox {DropDownStyle=ComboBoxStyle.DropDownList,Width=180};
 readonly CheckBox desktop=new CheckBox {Text="Asztali parancsikon létrehozása",Checked=true,AutoSize=true};
 readonly CheckBox startup=new CheckBox {Text="Indítás a Windowszal",Checked=false,AutoSize=true};
 readonly CheckBox migrate=new CheckBox {Text="A futó példány beállításainak átvétele, ha az új adatmappa üres",Checked=true,AutoSize=false};
 readonly CheckBox launch=new CheckBox {Text="CueWave indítása a telepítés után",Checked=true,AutoSize=true};
 readonly Button install=new Button {Text="Telepítés",Width=120,Height=38};
 readonly Label status=new Label {AutoSize=false,Height=45};
 [STAThread] static int Main(string[] args){
  Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);
  try{
   App.ConfigureArguments(args);
   if(args.Length>1&&args[0]=="--extract-test"){Extract(Path.GetFullPath(args[1]));return 0;}
   if(args.Length>0&&args[0]=="--uninstall"){Uninstall();return 0;}
   if(args.Length>0&&args[0]=="--install-quiet"){using(var setup=new Setup()){setup.quiet=true;setup.launch.Checked=false;setup.Install();return setup.installed?0:1;}}
   // Automatikus frissítés a futó CueWave-ből: ablak nélkül, a meglévő beállításokkal
   // (asztali parancsikont csak akkor, ha eddig is volt), utána csendes újraindítás.
   if(args.Length>0&&args[0]=="--update"){
    using(var setup=new Setup()){
     setup.quiet=true;setup.update=true;setup.launch.Checked=true;
     setup.desktop.Checked=File.Exists(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),App.ProductName+".lnk"));
     try{setup.Install();}catch(Exception e){
      bool en=App.English(App.DefaultData);
      MessageBox.Show((en?"The CueWave update could not be installed.\n\n":"A CueWave frissítése nem sikerült.\n\n")+e.Message+(en?"\n\nDownload the installer manually: ":"\n\nTöltsd le kézzel a telepítőt: ")+"https://github.com/B4251k4/cuewave/releases",en?"CueWave update":"CueWave frissítés",MessageBoxButtons.OK,MessageBoxIcon.Error);
      try{string exe=Path.Combine(App.InstallRoot,App.ProductName+".exe");if(File.Exists(exe))Process.Start(new ProcessStartInfo(exe){UseShellExecute=true});}catch{}
      return 1;
     }
     return setup.installed?0:1;
    }
   }
   Application.Run(new Setup());return 0;
  }catch(Exception e){if(args.Length>0){Console.Error.WriteLine(e.Message);return 1;}MessageBox.Show(e.Message,"CueWave telepítő",MessageBoxButtons.OK,MessageBoxIcon.Error);return 1;}
 }
 public Setup(){
  Text=App.DisplayName+" "+App.Version+" · Telepítő";ClientSize=new Size(560,620);FormBorderStyle=FormBorderStyle.FixedDialog;MaximizeBox=false;StartPosition=FormStartPosition.CenterScreen;BackColor=Color.FromArgb(17,27,34);ForeColor=Color.FromArgb(230,240,238);Font=new Font("Segoe UI",10);
  try{Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);}catch{}
  var title=new Label {Text="A zenéd is a műsor része.",Font=new Font("Segoe UI",21,FontStyle.Bold),AutoSize=false,Height=50,Dock=DockStyle.Top};
  var detail=new Label {Text=App.DisplayName+" "+App.Version+" · Windows x64\nBeépített futtatókörnyezet, tálcaikon és helyi OBS-overlay.\nTelepítési hely: "+App.InstallRoot,AutoSize=false,Height=90,Dock=DockStyle.Top};
  var panel=new FlowLayoutPanel {Dock=DockStyle.Fill,FlowDirection=FlowDirection.TopDown,WrapContents=false,AutoScroll=true,Padding=new Padding(24)};Controls.Add(panel);panel.Controls.Add(title);title.Width=500;panel.Controls.Add(detail);detail.Width=500;
  panel.Controls.Add(new Label{Text="Nyelv / Language",AutoSize=true});language.Items.AddRange(new object[]{"Magyar","English"});language.SelectedIndex=App.English(App.DefaultData)?1:0;panel.Controls.Add(language);
  using(var key=Registry.CurrentUser.OpenSubKey("Software\\Microsoft\\Windows\\CurrentVersion\\Run"))startup.Checked=key!=null&&key.GetValue(App.ProductName)!=null;
  foreach(var box in new[]{desktop,startup,migrate,launch}){box.Margin=new Padding(0,7,0,4);panel.Controls.Add(box);}migrate.Width=500;migrate.Height=45;
  status.Width=500;status.Margin=new Padding(0,16,0,4);panel.Controls.Add(status);install.FlatStyle=FlatStyle.Flat;install.BackColor=Color.FromArgb(98,223,186);install.ForeColor=Color.FromArgb(13,43,33);panel.Controls.Add(install);install.Click+=(s,e)=>{if(installed)Close();else Install();};AcceptButton=install;
  Action localize=()=>{english=language.SelectedIndex==1;Text=App.DisplayName+" "+App.Version+(english?" · Installer":" · Telepítő");title.Text=english?"Your music is part of the show.":"A zenéd is a műsor része.";detail.Text=App.DisplayName+" "+App.Version+" · Windows x64\n"+(english?"Bundled runtime, tray icon and local OBS overlay.\nInstall location: ":"Beépített futtatókörnyezet, tálcaikon és helyi OBS-overlay.\nTelepítési hely: ")+App.InstallRoot;desktop.Text=Ui("Asztali parancsikon létrehozása");startup.Text=Ui("Indítás a Windowszal");migrate.Text=Ui("A futó példány beállításainak átvétele, ha az új adatmappa üres");launch.Text=Ui("CueWave indítása a telepítés után");install.Text=Ui(installed?"Bezárás":"Telepítés");};language.SelectedIndexChanged+=(s,e)=>localize();localize();
 }
 string Ui(string text){return App.Translate(text,english);}
 static void Extract(string target){
  Directory.CreateDirectory(target);string prefix=Path.GetFullPath(target).TrimEnd(Path.DirectorySeparatorChar)+Path.DirectorySeparatorChar;
  using(var stream=Assembly.GetExecutingAssembly().GetManifestResourceStream("payload.zip")){
   if(stream==null)throw new IOException("Hiányzik a telepítőcsomag.");
   using(var zip=new ZipArchive(stream,ZipArchiveMode.Read))foreach(var entry in zip.Entries){
    string file=Path.GetFullPath(Path.Combine(target,entry.FullName));if(!file.StartsWith(prefix,StringComparison.OrdinalIgnoreCase))throw new IOException("Érvénytelen csomagútvonal.");
    if(string.IsNullOrEmpty(entry.Name)){Directory.CreateDirectory(file);continue;}Directory.CreateDirectory(Path.GetDirectoryName(file));using(var source=entry.Open())using(var output=File.Create(file))source.CopyTo(output);
   }
  }
 }
 void Install(){
  install.Enabled=false;language.Enabled=false;status.Text=Ui("A szerver leállítása és a program telepítése…");Application.DoEvents();
  try{
   string previous=null;if(migrate.Checked)try{var state=App.Request("/api/desktop");if(App.Running()&&App.IsProduct(state["product"]))previous=(string)state["dataPath"];}catch{}
   if(previous!=null&&!string.Equals(Path.GetFullPath(previous),App.DefaultData,StringComparison.OrdinalIgnoreCase)){
    var current=App.Request("/api/admin");string liveKey=(string)current["key"],targetKey=Path.Combine(App.DefaultData,"overlay-key.json"),oldKey=Path.Combine(previous,"overlay-key.json");
    string selected=File.Exists(targetKey)?targetKey:oldKey;
    if(File.Exists(selected)&&new System.Web.Script.Serialization.JavaScriptSerializer().Deserialize<string>(File.ReadAllText(selected))!=liveKey)throw new IOException("Eltérő Windows-adatnézet. Indítsd a telepítőt a Windows Intézőből. / Different Windows data view. Launch this installer from File Explorer.");
   }
   App.StopTray();App.StopServer();App.WaitForInstalledExit();
   Directory.CreateDirectory(App.DefaultData);
   if(previous!=null)App.MigrateData(previous,App.DefaultData);
   App.MigrateData(App.LegacyData,App.DefaultData);
   App.SaveLanguage(App.DefaultData,english);
   Extract(App.InstallRoot);
   Shortcut(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.StartMenu),"Programs",App.ProductName+".lnk"));
   if(desktop.Checked)Shortcut(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),App.ProductName+".lnk"));
   using(var key=Registry.CurrentUser.CreateSubKey("Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\"+App.ProductName)){
    key.SetValue("DisplayName",App.DisplayName);key.SetValue("DisplayVersion",App.Version);key.SetValue("Publisher","CueWave");key.SetValue("InstallLocation",App.InstallRoot);key.SetValue("DisplayIcon",Path.Combine(App.InstallRoot,App.ProductName+".exe"));key.SetValue("UninstallString","\""+Path.Combine(App.InstallRoot,"Uninstall.exe")+"\" --uninstall");key.SetValue("NoModify",1);key.SetValue("NoRepair",1);
   }
   using(var key=Registry.CurrentUser.CreateSubKey("Software\\Microsoft\\Windows\\CurrentVersion\\Run")){if(startup.Checked)key.SetValue(App.ProductName,App.StartupCommand(Path.Combine(App.InstallRoot,App.ProductName+".exe"),App.DefaultData));else key.DeleteValue(App.ProductName,false);}
   status.Text=Ui("Telepítés kész. A beállítások az alkalmazás frissítésekor is megmaradnak.");
   installed=true;install.Text=Ui("Bezárás");install.Enabled=true;
   if(launch.Checked)Process.Start(new ProcessStartInfo(Path.Combine(App.InstallRoot,App.ProductName+".exe")){UseShellExecute=true,Arguments=update?"--quiet --updated":""});
  }catch(Exception e){if(quiet)throw;status.Text=Ui("A telepítés nem fejeződött be.");install.Enabled=true;language.Enabled=true;MessageBox.Show(Ui(e.Message),Ui("CueWave telepítő"),MessageBoxButtons.OK,MessageBoxIcon.Error);}
 }
 static void Shortcut(string file){
  Directory.CreateDirectory(Path.GetDirectoryName(file));Type shellType=Type.GetTypeFromProgID("WScript.Shell");dynamic shell=Activator.CreateInstance(shellType);dynamic shortcut=shell.CreateShortcut(file);shortcut.TargetPath=Path.Combine(App.InstallRoot,App.ProductName+".exe");shortcut.Arguments="--data-dir \""+App.DefaultData+"\" --port "+App.Port;shortcut.WorkingDirectory=App.InstallRoot;shortcut.IconLocation=shortcut.TargetPath+",0";shortcut.Save();
 }
 static void Uninstall(){
  bool english=App.English(App.DefaultData);if(MessageBox.Show(english?"Uninstall CueWave?\nYour personal settings and Spotify connection will remain in the data folder.":"Eltávolítod a CueWave alkalmazást?\nA személyes beállítások és a Spotify-csatlakozás az adatmappában megmaradnak.",english?"Uninstall CueWave":"CueWave eltávolítása",MessageBoxButtons.YesNo,MessageBoxIcon.Question)!=DialogResult.Yes)return;
  App.StopTray();App.StopServer();Thread.Sleep(1000);
  foreach(string link in new[]{Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.StartMenu),"Programs",App.ProductName+".lnk"),Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),App.ProductName+".lnk")})try{File.Delete(link);}catch{}
  using(var key=Registry.CurrentUser.CreateSubKey("Software\\Microsoft\\Windows\\CurrentVersion\\Run"))key.DeleteValue(App.ProductName,false);
  Registry.CurrentUser.DeleteSubKeyTree("Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\"+App.ProductName,false);
  string helper=Path.Combine(Path.GetTempPath(),"CueWave-Cleanup-"+Guid.NewGuid().ToString("N")+".exe");File.Copy(Path.Combine(App.InstallRoot,App.ProductName+".exe"),helper);
  Process.Start(new ProcessStartInfo(helper,"--cleanup \""+App.InstallRoot+"\" "+Process.GetCurrentProcess().Id){UseShellExecute=false,CreateNoWindow=true,WindowStyle=ProcessWindowStyle.Hidden});
 }
}
