export const names=["lamp","cup","sofa","curtain","espresso","tiles","stool","window","table","plant","shelves","runner","cloth"]
// Centres in the tall lobby's 450 x 1000 coordinate system
export const boxes=[[197,223,124,150],[217,616,122,81],[283,366,330,132],[233,243,158,429],[96,405,68,80],[59,227,118,120],[40,531,72,85],[358,276,180,323],[225,710,450,300],[109,303.5,68,109],[63,329,126,87],[60,466,111,48],[225,691,352,166]]

export const layout={
 models:[0,0,0,0,1,0,0,1,0,1,0,1,1],
 poses:{
  "plant-0":{x:29,y:21,size:187,angle:0},
  "curtain-0":{x:23,y:-37,size:127,angle:0},
  "lamp-0":{x:1,y:-99,size:100,angle:0},
  "stool-0":{x:17,y:-4,size:100,angle:0},
  "espresso-0":{x:-11,y:-6,size:100,angle:0},
  "cloth-1":{x:-85,y:37,size:175,angle:0},
  "cup-0":{x:-114,y:8,size:100,angle:0},
  "sofa-0":{x:0,y:0,size:100,angle:0}
 }
}
export function placement(i:number,t:typeof layout.poses["lamp-0"]){
 const [x,y]=boxes[i]! as [number,number]
 const cy=y-([0,3,4,5].includes(i)?0:156)
 return "translate("+(x+t.x)+" "+(cy+t.y)+") rotate("+t.angle+") scale("+t.size/100+") translate("+(-x)+" "+(-cy)+")"
}
export function categoryPose(i:number){
 const model=i===12?1:0
 return layout.poses[(names[i]+"-"+model) as keyof typeof layout.poses]
}
export function decorTransform(i:number){
 const pose=categoryPose(i)
 return pose?placement(i,pose):undefined
}
const cup=layout.poses["cup-0"]
export const samplePosition={left:(217+cup.x)/4.5+"%",top:(616+cup.y-156)/10+"%",transform:"translate(-50%,-50%)"}
