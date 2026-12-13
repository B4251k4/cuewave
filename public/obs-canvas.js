// Measured widget dimensions, with room for its current reveal/exit animations.
export function recommendedCanvas(width,height,settings={}){
 if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)return null;
 const modes=[settings.enter,settings.exit];
 let x=settings.glow?48:36,y=x;
 if(modes.some(m=>['left','right'].includes(m)))x=Math.max(x,156);
 if(modes.some(m=>['top','bottom'].includes(m)))y=Math.max(y,126);
 if(modes.some(m=>['grow','shrink','tilt-left','tilt-right','swing-left','swing-right'].includes(m))){x=Math.max(x,width*.3+48);y=Math.max(y,width*.15+height*.3+48);}
 const even=n=>Math.ceil(n/2)*2;
 return {width:even(width+2*x),height:even(height+2*y)};
}
