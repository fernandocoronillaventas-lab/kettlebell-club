/* Pilot motion timing, separate from production viewer. Pose parameters are illustrative, not motion capture. */
(function(root){'use strict';
const pilots=['Deadlift','Goblet squat','Russian swing','Clean','Reverse lunge'];
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
function sample(t,frames){for(let i=1;i<frames.length;i++)if(t<=frames[i][0]){const [a,x]=frames[i-1],[b,y]=frames[i];return x+(y-x)*smooth((t-a)/(b-a))}return frames[frames.length-1][1]}
function state(kind,t){t=Math.max(0,Math.min(1,t));const c=frames=>sample(t,frames);let depth=(1-Math.cos(2*Math.PI*t))/2,arm=depth,rack=0,step=0,lift=0,label='Movimiento';
 if(kind==='hinge'){depth=c([[0,0],[.10,0],[.49,1],[.57,1],[.88,0],[1,0]]);label=t<.1||t>=.88?'Posición erguida':t<.49?'Bisagra controlada':t<.57?'Posición inferior':'Extensión de cadera'}
 else if(kind==='goblet'){depth=c([[0,0],[.08,0],[.46,1],[.56,1],[.91,0],[1,0]]);label=t<.08||t>=.91?'De pie':t<.46?'Descenso controlado':t<.56?'Posición inferior':'Subida'}
 else if(kind==='swing'){depth=c([[0,1],[.16,0],[.57,0],[.94,1],[1,1]]);arm=c([[0,0],[.08,0],[.39,1],[.47,1],[.88,0],[1,0]]);label=t<.16?'Extensión de cadera':t<.47?'Flotación de la pesa':t<.64?'Retorno de la pesa':'Bisagra'}
 else if(kind==='clean'){depth=c([[0,.85],[.10,1],[.30,0],[.71,0],[.94,.85],[1,.85]]);rack=c([[0,0],[.14,0],[.37,1],[.67,1],[.94,0],[1,0]]);label=t<.14?'Preparación':t<.37?'Cargada hacia el rack':t<.67?'Rack estable':'Retorno controlado'}
 else if(kind==='reverse'){step=c([[0,0],[.20,1],[.81,1],[1,0]]);depth=c([[0,0],[.21,0],[.49,1],[.57,1],[.80,0],[1,0]]);lift=.055*Math.sin(Math.PI*step);label=t<.20?'Paso hacia atrás':t<.49?'Descenso':t<.57?'Posición inferior':t<.80?'Subida':'Regreso'}
 return {depth,arm,rack,step,lift,label};
}
root.KB_MOTION_PILOT={pilots,state,sample};
})(typeof window==='undefined'?globalThis:window);