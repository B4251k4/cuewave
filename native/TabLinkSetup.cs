using System;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Drawing;
using System.Windows.Forms;
using System.Collections.Generic;

[assembly: AssemblyVersion("1.4.0.11")]
[assembly: AssemblyFileVersion("1.4.0.11")]
[assembly: AssemblyInformationalVersion("1.4.0-beta.11")]
[assembly: AssemblyTitle("CueWave Tab Link Beta Setup")]
[assembly: AssemblyProduct("CueWave Tab Link Beta")]
[assembly: AssemblyCompany("CueWave")]

static class TabLinkSetup {
 internal const string Version="1.4.0-beta.11";
 internal static readonly string Target=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Programs","CueWave Tab Link","extension");
 internal static readonly string[] Files={"manifest.json","reader.js","worker.js","popup.html","popup.js","popup.css","icon.png"};
 [STAThread] static int Main(string[] args){
  try{
   if(args.Length==2&&args[0]=="--extract-test"){Extract(args[1]);return 0;}
   if(args.Length==2&&args[0]=="--preview-test"){
    Directory.CreateDirectory(args[1]);Application.EnableVisualStyles();
    using(var form=new TabLinkForm()){form.Render(Path.Combine(args[1],"tab-link-setup-HU.png"));form.SetLanguage(true);form.Render(Path.Combine(args[1],"tab-link-setup-EN.png"));}return 0;
   }
   if(args.Length!=0)return 2;
   Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);Application.Run(new TabLinkForm());return 0;
  }catch(Exception e){if(args.Length==0)MessageBox.Show(e.Message,"CueWave Tab Link",MessageBoxButtons.OK,MessageBoxIcon.Error);return 1;}
 }
 internal static void Extract(string directory){
  string target=Path.GetFullPath(directory),prefix=target.TrimEnd(Path.DirectorySeparatorChar)+Path.DirectorySeparatorChar;
  for(var parent=new DirectoryInfo(target);parent!=null;parent=parent.Parent)if(parent.Exists&&(parent.Attributes&FileAttributes.ReparsePoint)!=0)throw new IOException("A telepitesi utvonal nem lehet atiranyitott mappa. / Redirected folders are not supported.");
  var buffers=new Dictionary<string,byte[]>();
  using(var stream=Assembly.GetExecutingAssembly().GetManifestResourceStream("extension.zip")){
   if(stream==null)throw new IOException("Hianyzo Tab Link csomag. / Missing Tab Link package.");
   using(var zip=new ZipArchive(stream,ZipArchiveMode.Read))foreach(var entry in zip.Entries){
    if(Array.IndexOf(Files,entry.FullName)<0||entry.Length>2000000||buffers.ContainsKey(entry.FullName))throw new IOException("Ervenytelen Tab Link csomag. / Invalid Tab Link package.");
    using(var source=entry.Open())using(var memory=new MemoryStream()){source.CopyTo(memory);buffers.Add(entry.FullName,memory.ToArray());}
   }
  }
  if(buffers.Count!=Files.Length)throw new IOException("Hianyos Tab Link csomag. / Incomplete Tab Link package.");
  Directory.CreateDirectory(target);
  foreach(string name in Files){
   string file=Path.GetFullPath(Path.Combine(target,name));if(!file.StartsWith(prefix,StringComparison.OrdinalIgnoreCase))throw new IOException("Invalid path");
   if(File.Exists(file)&&(File.GetAttributes(file)&FileAttributes.ReparsePoint)!=0)throw new IOException("Redirected file");
   string temp=file+"."+Guid.NewGuid().ToString("N")+".tmp";
   try{using(var output=new FileStream(temp,FileMode.CreateNew,FileAccess.Write,FileShare.None)){byte[] bytes=buffers[name];output.Write(bytes,0,bytes.Length);output.Flush(true);}if(File.Exists(file))File.Replace(temp,file,null);else File.Move(temp,file);}
   finally{if(File.Exists(temp))File.Delete(temp);}
  }
 }
}

sealed class TabLinkForm:Form {
 bool english;
 readonly Label title=new Label(),intro=new Label(),step1=new Label(),step2=new Label(),step3=new Label(),step4=new Label(),state=new Label(),finish=new Label();
 readonly Button language=new Button();
 readonly Button install=new Button(),chrome=new Button(),edge=new Button(),copyPath=new Button(),close=new Button();
 readonly TextBox path=new TextBox();
 public TabLinkForm(){
  Text="CueWave Tab Link Beta";ClientSize=new Size(720,720);FormBorderStyle=FormBorderStyle.FixedDialog;MaximizeBox=false;StartPosition=FormStartPosition.CenterScreen;AutoScaleMode=AutoScaleMode.Dpi;
  BackColor=Color.FromArgb(16,25,31);ForeColor=Color.FromArgb(227,241,237);Font=new Font("Segoe UI",10);
  try{Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);}catch{}
  title.SetBounds(28,24,500,40);title.Font=new Font("Segoe UI",21,FontStyle.Bold);title.ForeColor=Color.FromArgb(115,225,192);Controls.Add(title);
  ButtonAt(language,558,28,130,32);language.Click+=(s,e)=>SetLanguage(!english);
  intro.SetBounds(28,76,660,56);intro.ForeColor=Color.FromArgb(172,194,201);Controls.Add(intro);
  LabelAt(step1,28,144,660,27);ButtonAt(install,28,181,340,42);state.SetBounds(28,231,660,38);state.ForeColor=Color.FromArgb(115,225,192);Controls.Add(state);
  LabelAt(step2,28,282,660,45);ButtonAt(chrome,28,335,316,40);ButtonAt(edge,358,335,330,40);
  LabelAt(step3,28,395,660,46);path.SetBounds(28,451,660,31);path.ReadOnly=true;path.Text=TabLinkSetup.Target;path.BackColor=Color.FromArgb(27,42,50);path.ForeColor=ForeColor;Controls.Add(path);ButtonAt(copyPath,28,495,316,40);
  LabelAt(step4,28,556,660,52);finish.SetBounds(28,614,660,39);finish.ForeColor=Color.FromArgb(172,194,201);Controls.Add(finish);ButtonAt(close,548,665,140,36);
  install.Click+=(s,e)=>{install.Enabled=false;try{TabLinkSetup.Extract(TabLinkSetup.Target);state.Text=english?"Files installed. Complete steps 2-4 in your browser.":"A fájlok telepítve. Folytasd a 2–4. lépéssel a böngészőben.";}catch(Exception error){state.Text=error.Message;}finally{install.Enabled=true;}};
  chrome.Click+=(s,e)=>Copy("chrome://extensions");edge.Click+=(s,e)=>Copy("edge://extensions");copyPath.Click+=(s,e)=>Copy(TabLinkSetup.Target);close.Click+=(s,e)=>Close();
  SetLanguage(false);
 }
 void LabelAt(Label label,int x,int y,int w,int h){label.SetBounds(x,y,w,h);Controls.Add(label);}
 void ButtonAt(Button button,int x,int y,int w,int h){button.SetBounds(x,y,w,h);button.FlatStyle=FlatStyle.Flat;button.BackColor=Color.FromArgb(34,69,60);button.ForeColor=ForeColor;Controls.Add(button);}
 void Copy(string value){try{Clipboard.SetText(value);state.Text=english?"Copied. Paste with Ctrl+V.":"Másolva. Beillesztés: Ctrl+V.";}catch(Exception e){state.Text=e.Message;}}
 internal void SetLanguage(bool en){english=en;language.Text=en?"Magyar":"English";
  title.Text="CueWave Tab Link";Text="CueWave Tab Link Beta "+TabLinkSetup.Version;
  intro.Text=en?"QUICK SETUP · Chrome / Edge\nPrepares the extension files. Browser approval is a separate manual step.":"GYORS-ELŐKÉSZÍTŐ · Chrome / Edge\nTelepíti a bővítmény fájljait. A böngészőben külön, kézzel kell betöltened.";
  step1.Text=en?"1. Install files into a permanent folder":"1. Telepítsd a fájlokat egy állandó mappába";
  install.Text=en?"Install / update extension files":"Bővítményfájlok telepítése / frissítése";
  step2.Text=en?"2. Copy your browser's extensions address below, paste it into the address bar\nand enable Developer mode.":"2. Másold ki a böngésződ bővítménykezelő-címét, illeszd a címsorba,\nmajd kapcsold be a Fejlesztői módot.";
  chrome.Text=en?"Copy Chrome address":"Chrome-cím másolása";edge.Text=en?"Copy Edge address":"Edge-cím másolása";
  step3.Text=en?"3. Click Load unpacked in the browser. Select this folder:\nThe ZIP or this installer file is not the folder to select.":"3. A böngészőben: Kicsomagolt bővítmény betöltése / Load unpacked.\nEzt a mappát válaszd, ne a ZIP-et vagy ezt a telepítőt:";
  copyPath.Text=en?"Copy extension folder path":"Bővítménymappa útvonalának másolása";
  step4.Text=en?"4. CueWave → Music source → Browser tab → Copy key.\nExtension: http://127.0.0.1:3080 → paste key → Pair → select music tab → Pin.":"4. CueWave → Zenei forrás → Böngészőlap → Kulcs másolása.\nBővítmény: http://127.0.0.1:3080 → kulcs → Párosítás → zenés lap → Követés.";
  finish.Text=en?"Updates use the same folder. In the browser click the extension's Reload button.\nRun CueWave and the browser on the same PC.":"Frissítéskor ugyanez a mappa marad. A böngészőben kattints a bővítmény Újratöltés gombjára.\nA CueWave és a böngésző ugyanazon a gépen fusson.";
  close.Text=en?"Close":"Bezárás";
 }
 internal void Render(string filename){
  PerformLayout();IntPtr formHandle=Handle;foreach(Control child in Controls){IntPtr childHandle=child.Handle;}
  using(var bitmap=new Bitmap(Width,Height)){
   DrawToBitmap(bitmap,new Rectangle(0,0,Width,Height));
   int borderX=(Width-ClientSize.Width)/2,borderY=Height-ClientSize.Height-borderX;
   foreach(Control child in Controls)child.DrawToBitmap(bitmap,new Rectangle(borderX+child.Left,borderY+child.Top,child.Width,child.Height));
   bitmap.Save(filename,System.Drawing.Imaging.ImageFormat.Png);
  }
 }
}
