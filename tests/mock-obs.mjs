import http from 'node:http';
import {createHash} from 'node:crypto';
export async function mockObs(){
 const sockets=new Set(),requests=[],identifies=[];let current='Játék';
 const frame=(socket,data,opcode=1)=>{const body=Buffer.isBuffer(data)?data:Buffer.from(JSON.stringify(data));const head=body.length<126?Buffer.from([128|opcode,body.length]):Buffer.from([128|opcode,126,body.length>>8,body.length&255]);socket.write(Buffer.concat([head,body]));};
 const server=http.createServer((req,res)=>{res.end('OBS test fixture');});
 server.on('upgrade',(req,socket)=>{
  const accept=createHash('sha1').update(req.headers['sec-websocket-key']+'258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: '+accept+'\r\n\r\n');sockets.add(socket);socket.on('close',()=>sockets.delete(socket));socket.on('error',()=>{});
  frame(socket,{op:0,d:{rpcVersion:1,authentication:{salt:'test-salt',challenge:'test-challenge'}}});let buffer=Buffer.alloc(0);
  socket.on('data',chunk=>{
   buffer=Buffer.concat([buffer,chunk]);
   while(buffer.length>=2){let length=buffer[1]&127,offset=2;if(length===126){if(buffer.length<4)return;length=buffer.readUInt16BE(2);offset=4;}if(length===127){socket.destroy();return;}const masked=!!(buffer[1]&128);if(buffer.length<offset+(masked?4:0)+length)return;const mask=masked?buffer.subarray(offset,offset+4):null;if(masked)offset+=4;const payload=Buffer.from(buffer.subarray(offset,offset+length)),opcode=buffer[0]&15;buffer=buffer.subarray(offset+length);if(masked)for(let i=0;i<payload.length;i++)payload[i]^=mask[i%4];if(opcode===8){frame(socket,Buffer.alloc(0),8);socket.end();return;}if(opcode!==1)continue;
    const message=JSON.parse(payload.toString());
    if(message.op===1){identifies.push(message.d);frame(socket,{op:2,d:{negotiatedRpcVersion:1}});}
    if(message.op===6){requests.push(message.d.requestType);frame(socket,{op:7,d:{requestType:message.d.requestType,requestId:message.d.requestId,requestStatus:{result:true,code:100},responseData:{currentProgramSceneName:current,scenes:['Játék','Beszélgetés','Szünet'].map(sceneName=>({sceneName}))}}});}
   }
  });
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 return {url:'ws://127.0.0.1:'+server.address().port,requests,identifies,switch(scene){current=scene;for(const socket of sockets)frame(socket,{op:5,d:{eventType:'CurrentProgramSceneChanged',eventData:{sceneName:scene}}});},async close(){for(const socket of sockets)socket.destroy();await new Promise(r=>server.close(r));}};
}
