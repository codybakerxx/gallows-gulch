import sys; sys.path.insert(0,'/home/claude/art'); from bpyu import *
S=reset(1500,620,24)
outs=['male_worksuit01','male_casualsuit01','male_casualsuit02','male_casualsuit03','male_casualsuit04','male_casualsuit05','male_casualsuit06','male_elegantsuit01','toigo_male_double-breasted_suit','toigo_suit_with_jacket_and_bowtie']
for i,o in enumerate(outs):
    h=mh.Human(1.0,muscle=.6,weight=.5,height=.55,old=.35 if i%2 else 0); human(S,h,(i-4.5)*.95,'skin_middleage_caucasian_male_bare.jpg',o,'short02' if i%2 else 'short04','shoes03',[('eyebrows','eyebrows_','eyebrow00%d'%(1+i%6)),('eyelashes','eyelashes_','eyelashes01')])
cam(S,(0,-11,1.4),(0,0,.95),46); render(S,'/home/claude/rig/out/line.png')
cam(S,(-3.35,-1.1,1.72),(-3.33,0,1.62),24); S.render.resolution_x=700; S.render.resolution_y=620; S.cycles.samples=48; render(S,'/home/claude/rig/out/face1.png')
