// Resolution-independent, locally drawn topographic wallpaper.
function drawLandscape(canvas,style,dark) {
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h)return;
  const d=Math.min(devicePixelRatio,2);
  canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
  if(style==='plain')return;
  const g=canvas.getContext('2d');g.scale(d,d);
  const ink=style==='ink';
  const hues=dark?(ink?['#2b303a','#3f4650','#171b24','#090b11']:['#2a244e','#504586','#211d46','#111123']):(ink?['#dce1e6','#a4acb7','#6c7481','#29323f']:['#e1dffe','#b6b3fa','#8882ea','#4d48a9']);
  function layer(k,points,depth,col){
    const y=(x,t)=>{
      const f=x/w;
      return h*(points[0]+points[1]*Math.sin(f*points[2]+points[3]+t*.35)+.023*Math.cos(f*13+points[3]+t*.8)+t*depth*(1+.31*Math.cos(f*5+k)));
    };
    const stroke=t=>{
      g.beginPath();for(let x=-3;x<=w+5;x+=3)g.lineTo(x,y(x,t));
    };
    const bg=g.createLinearGradient(0,h*.2,w,h*.7);
    bg.addColorStop(0,col);bg.addColorStop(.52,col+'9c');bg.addColorStop(1,col);
    stroke(0);g.lineTo(w,h);g.lineTo(0,h);g.closePath();g.fillStyle=bg;g.fill();
    g.lineWidth=.8;
    for(let i=0;i<85;i++){
      const t=i/84;stroke(t);
      g.strokeStyle=(dark?'rgba(225,222,255,':'rgba(255,255,255,')+(.08+.41*(1-t))+')';g.stroke();
    }
  }
  layer(0,[.52,.18,5.7,-1.18],.94,hues[0]);
  layer(1,[.64,.174,5.95,.3],.86,hues[1]);
  layer(2,[.825,.224,4.1,-1.55],.92,hues[2]);
  layer(3,[.936,.215,5,0.48],.89,hues[3]);
}

