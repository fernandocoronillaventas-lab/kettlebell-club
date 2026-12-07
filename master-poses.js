/* Draft motion data, no per-exercise mesh or renderer. Edit in master-rig.html. */
(function(root){const R=root.KB_RIG;const pose=(o={})=>R.sanitize({...R.neutral(),...o});const make=(name,seconds,a,b,c=a)=>R.validateClip({schema:1,name,seconds,frames:[{t:0,pose:a},{t:.48,pose:b},{t:1,pose:c}]});
const hold=pose({bell:'double',gripL:1,gripR:1});
const hinge=pose({...hold,root:[0,-.15,-.20],joints:{pelvis:[48,0,0]},leftHand:[.02,-.02,0],rightHand:[-.02,-.02,0]});
const squatTop=pose({bell:'shared',gripL:1,gripR:1,leftHand:[-.12,.37,.20],rightHand:[.12,.37,.20],leftElbow:[.7,-1,0],rightElbow:[-.7,-1,0]});
const squatBottom=pose({...squatTop,root:[0,-.40,-.12],leftFoot:[.04,0,0],rightFoot:[-.04,0,0],joints:{pelvis:[17,0,0]}});
const rowBottom=hinge,rowTop=pose({...hinge,leftHand:[.02,.29,-.18],rightHand:[-.02,.29,-.18],leftElbow:[.4,0,-1],rightElbow:[-.4,0,-1]});
const swingDown=pose({...hinge,bell:'shared',leftHand:[-.13,.06,-.08],rightHand:[.13,.06,-.08]});
const swingUp=pose({...swingDown,root:[0,0,0],joints:{},leftHand:[-.13,.49,.49],rightHand:[.13,.49,.49]});
const rack=pose({bell:'right',gripR:1,rightHand:[.06,.44,.14],rightElbow:[-.55,-1,0]});
const press=pose({...rack,rightHand:[-.015,.99,.02]});
const lunge=pose({...squatTop,root:[0,-.30,-.10],rightFoot:[0,.06,-.60],joints:{pelvis:[10,0,0],foot_r:[42,0,0]}});
const turn=pose({joints:{spine_02:[0,18,0],spine_03:[0,20,0],neck_01:[0,15,0]},leftHand:[-.10,.30,.19],rightHand:[.10,.30,.19]});
const open=pose({leftHand:[.47,.54,.05],rightHand:[-.47,.54,.05]});
root.KB_RIG_POSES={neutral:pose(),hold,hinge,squatTop,squatBottom,rowTop,swingDown,swingUp,rack,press,lunge,turn,open};
root.KB_RIG_CLIPS=[make('Peso muerto',4,hold,hinge),make('Sentadilla goblet',4,squatTop,squatBottom),make('Remo doble',3.6,rowBottom,rowTop),make('Swing ruso',2.4,swingDown,swingUp),make('Press unilateral',4,rack,press),make('Zancada inversa',4,squatTop,lunge),make('Rotación de tronco',4,pose(),turn),make('Movilidad de hombros',4,pose(),open)];
})(typeof window==='undefined'?globalThis:window);