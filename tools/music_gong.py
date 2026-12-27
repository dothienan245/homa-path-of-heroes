"""“Before the Shackle Closes” (Trước Giờ Khép Gông), a song of the main menu: 12/8, 80 beats a minute, D minor, then F major, ending in D major.
Five colours come in one after another, lie on top of each other and lead into the theme "Đường Anh Hùng"; a hammer and a steam engine keep the time.
Renders assets/audio/music/gong.mp3: 0.1 s before the song and its first 0.5 s after it, like the other pieces.   python3 tools/music_gong.py   (needs numpy, scipy, mido, ffmpeg, fluidsynth and FluidR3_GM.sf2)"""
import numpy as np, mido, subprocess, os, sys, wave
from scipy.signal import lfilter, butter, sosfilt, fftconvolve
SR=44100; P=60/80/3; BAR=12*P                      # P: một phần mười hai của ô nhịp
SF="/usr/share/sounds/sf2/FluidR3_GM.sf2"; HERE=os.path.dirname(os.path.abspath(__file__)); import tempfile; os.chdir(tempfile.mkdtemp()); os.makedirs("tang")
rng=np.random.default_rng(1859)
N={'C':0,'Db':1,'D':2,'Eb':3,'E':4,'F':5,'Gb':6,'G':7,'Ab':8,'A':9,'Bb':10,'B':11}
def m(s): return s if isinstance(s,int) else (int(s[-1])+1)*12+N[s[:-1]]
# ---- khung bài (ô nhịp)
B_MO,B_CL,B_NC,B_CT,B_NV,B_DL,B_CH,B_CT2,B_CB,B_END=0,4,8,12,16,20,24,32,40,50; BARS=53
PROG=[('D','A'),('Bb','F'),('F','C'),('C','G')]   # Rê thứ, Si giáng, Fa, Đô
E={}                                               # tầng -> [(xung, dài, nốt, lực)]
def add(st,bar,ev,dv=0,tr=0):
    for a,d,n,v in ev: E.setdefault(st,[]).append((bar*12+a,d,m(n)+tr,max(1,min(127,v+dv))))
def seq(notes,v=84):                               # [(nốt, dài)] nối tiếp; None là nghỉ
    o=[];t=0
    for n,d in notes:
        if n: o.append((t,d,n,v))
        t+=d
    return o
# ---- năm nét nhạc, mỗi nét bốn ô trên cùng hoà âm để chồng lên nhau được
def cl(bar,dv=0,horn=True):                        # Cựu Lịch: 11 tiếng đều, tiếng thứ 12 bỏ trống; kèn cor gọi mọi người lại
    pat=[['D3','A3','D4','A3','F3','A3','D4','A3','D3','A3','F3'],['Bb2','F3','Bb3','F3','D3','F3','Bb3','F3','Bb2','F3','D3'],['F3','C4','F4','C4','A3','C4','F4','C4','F3','C4','A3'],['C3','G3','C4','G3','D3','G3','C4','G3','C3','G3','D3']]
    for b in range(4): add('cello',bar+b,[(i,.75,n,70+(12 if i%3==0 else 0)) for i,n in enumerate(pat[b])],dv)
    if horn: add('horn',bar,seq([('D4',6),('A4',5.6),(None,.4),('G4',3),('F4',3),('D4',5.6),(None,.4),('F4',6),('C5',5.6),(None,.4),('A4',3),('G4',7.6),(None,1.4)],92),dv)
def nc(bar,dv=0):                                  # Nhát Cuối: nhịp thẳng 8 cắt ngang nhịp 12, câu nào cũng đứt giữa chừng
    q=1.5; hit=['xx.xxx..','xx.xxx..','xx.xxxx.','x.x.x...']; top=[['D4','D4','F4','D4','G4'],['D4','D4','F4','D4','Bb3'],['C4','C4','F4','A4','G4','F4'],['G4','G4','C5']]; low=['D2','Bb1','F2','C2']
    for b in range(4):
        k=0
        for i,c in enumerate(hit[b]):
            if c=='x':
                t=top[b][k];k+=1; v=100+(14 if i in(0,3) else 0)
                add('trom',bar+b,[(i*q,.7,t,v)],dv); add('trom',bar+b,[(i*q,.7,m(t)-12,v-6)],dv); add('basses',bar+b,[(i*q,.7,low[b],v),(i*q,.7,m(low[b])+12,v-8)],dv); add('snare',bar+b,[(i*q,.4,38,66 if i%3 else 84)],dv)
def ct(bar,dv=0):                                  # Còn Thức: sáo ngân dài, câu nào cũng đi lên rồi để ngỏ
    add('sao',bar,seq([('A4',3),('C5',3),('D5',5.8),(None,.2),('D5',3),('F5',2),('D5',1),('G5',5.8),(None,.2),('A5',5),('G5',1),('F5',3),('G5',3),('G5',10.5),(None,1.5)],88),dv)
def ctpad(bar,dv=0):
    for b,ns in enumerate([['D3','A3','D4','F4'],['Bb2','F3','D4','F4'],['F3','C4','F4','A4'],['C3','G3','C4','G4']]): add('str',bar+b,[(0,12.3,n,62) for n in ns],dv)
def nv(bar,dv=0):                                  # Ngàn Vết: tranh chạy dồn, bầu than, trống dày
    run=[['D4','F4','G4','A4','C5','A4','G4','A4','C5','D5','C5','A4'],['D4','F4','G4','Bb4','D5','Bb4','G4','F4','G4','Bb4','D5','F5'],['C4','F4','A4','C5','D5','C5','A4','C5','F5','D5','C5','A4'],['G4','C5','D5','G5','F5','D5','C5','D5','C5','A4','G4','F4']]
    for b in range(4):
        add('tranh',bar+b,[(i,1.6,n,72+(20 if i in(0,5,8) else 0)) for i,n in enumerate(run[b])],dv)
        add('com',bar+b,[(i,.5,n,v) for i,n,v in [(0,50,108),(1,57,60),(2,57,78),(3,50,84),(4,57,70),(5,50,98),(6,57,64),(7,57,80),(8,50,100),(9,57,72),(10,57,86),(11,57,64)]],dv)
    add('bau',bar,[(0,5,'A4',90),(5,7,'D5',96),(12,6,'F5',96),(18,6,'D5',88),(24,5,'C5',90),(29,7,'F5',98),(36,5,'G5',94),(41,7,'D5',84)],dv)
def dl(bar,dv=0,mel=True):                         # nét trầm nằm dưới cùng, chỉ nghe rõ khi mọi thứ lặng đi
    s=seq([('D3',6),('F3',3),('G3',3),('F3',6),('D3',3),('C3',3),('F3',3),('G3',3),('A3',6),('G3',9),(None,3)],86)
    add('trung',bar,s,dv); add('bass',bar,[(a,d,m(n)-12,v) for a,d,n,v in s],dv)
# ---- câu nhạc cao trào: giai điệu "Đường Anh Hùng" của game, chuyển sang Rê thứ
HERO=[('D4',4.5),('F4',1.5),('G4',6),('C5',3),('A4',3),('G4',1.5),('F4',1.5),('G4',3),('D4',3),('G4',3),('A4',6),('C5',9),(None,3),
      ('D5',3),('C5',1.5),('A4',1.5),('C5',3),('G4',3),('A4',4.5),('G4',1.5),('F4',6),('G4',1.5),('F4',1.5),('D4',3),('F4',3),('C5',3),('D5',11.5),(None,.5)]
HB=[[('D2','G2')],[('F2','C2')],[('Bb1','F2')],[('C2','C2')],[('Bb1','C2')],[('D2','Bb1')],[('G2','C2')],[('D2','D2')]]
CH={'D':['D3','A3','D4','F4','A4'],'G':['G3','D4','G4','Bb4'],'F':['F3','C4','F4','A4'],'C':['C3','G3','C4','E4','G4'],'Bb':['Bb2','F3','Bb3','D4','F4'],'A':['A2','E3','A3','D4','E4']}
# == xếp bài. Không đoạn nào tắt hẳn khi đoạn sau vào: nét cũ lùi xuống làm nền, nét mới lấy đà từ ô trước
VOI=dict(D=['D3','A3','D4','F4'],Bb=['Bb2','Bb3','D4','F4'],F=['F3','A3','C4','F4'],C=['C3','G3','C4','G4'],G=['G2','Bb3','D4','G4'],Dt=['D3','A3','D4','Gb4'])
def pad(bar,chs,v0,v1):                            # nền dây liền mạch, to dần từ v0 tới v1
    n=len(chs)
    for i,c in enumerate(chs):
        for x in VOI[c]: add('nend',bar+i,[(0,12.7,x,int(v0+(v1-v0)*i/max(1,n-1)))])
def run(bar,p,ns,v0,v1,st='chay',L=.5):            # chạy nốt lấy đà vào đoạn sau
    add(st,bar,[(p+i*L,L*1.15,n,int(v0+(v1-v0)*i/len(ns))) for i,n in enumerate(ns)])
R4=['D','Bb','F','C']
add('dn',0,[(0,54,'D2',56),(0,54,'A2',46)])
pad(2,['D','C'],34,48); pad(B_CL,R4*2,50,60); pad(B_CT,R4*2,64,74); pad(B_DL,R4,62,72); pad(B_CH,R4*2,66,96)
# kèn cor gọi từ xa ngay phần mở, là ba nốt đầu của câu cao trào
add('horn',2,seq([('D4',4.5),('F4',1.5),('G4',6),('A4',9),('G4',1.5),('F4',1.5)],62))
cl(B_CL,4); cl(B_NC,-20,horn=False); cl(B_CT,-30,horn=False); cl(B_NV,-22,horn=False)
add('trom',B_NC-1,[(9,.7,'D4',84),(10.5,.7,'F4',92),(9,.7,'D3',80),(10.5,.7,'F3',88)]); nc(B_NC,4)
add('horn',B_NC,seq([('D4',11.5),(None,.5),('F4',11.5),(None,.5),('A4',11.5),(None,.5),('G4',6),('C5',5.6),(None,.4)],70))
add('sao',B_CT-1,[(7.5,1.4,'F4',64),(9,3,'G4',74)]); ct(B_CT,4)
add('horn',B_CT+2,seq([('C4',6),('F4',6),('G4',6),('A4',3),('C5',3)],74))
for b in range(2): add('com',B_CT+2+b,[(i,.5,50 if i%3==0 else 57,30+b*26+i*2) for i in range(12)])
run(B_NV-1,6,['D4','F4','G4','A4','C5','D5','F5','G5','A5','G5','F5','D5'],50,84,'tranh'); nv(B_NV,4)
add('horn',B_NV,seq([('D4',6),('A4',5.6),(None,.4),('F4',6),('D4',5.6),(None,.4),('F4',6),('C5',5.6),(None,.4),('G4',6),('C5',6)],84))
dl(B_DL,4)
add('horn',B_DL+2,seq([('A3',12),('C4',6),('E4',6)],72))
cl(B_CH,-8,horn=False); cl(B_CH+4,2); dl(B_CH,-6); dl(B_CH+4)
nc(B_CH,-14); nc(B_CH+4,2); ct(B_CH+4,6); nv(B_CH+4,-6)
add('horn',B_CH,seq([('D4',6),('A4',6),('D4',3),('F4',3),('Bb4',6),('A4',6),('C5',6),('C5',3),('A4',3),('G4',6)],84))
add('brass',B_CH+6,seq([('F4',6),('A4',5.8),(None,.2),('G4',3),('A4',3),('C5',3),('E5',2.8)],92))
run(B_CT2-1,6,['C4','D4','E4','G4','A4','C5','D5','E5','G5','A5','C6','D6'],70,112)
# cao trào 1: Rê thứ
h=seq(HERO,114); lo=lambda h,k,dv:[(a,d,m(n)-k,v+dv) for a,d,n,v in h]
add('brass',B_CT2,h); add('trom',B_CT2,lo(h,12,-8)); add('horn',B_CT2,h); add('trumpet',B_CT2,lo([x for x in h if x[0]>=48],0,-14)); add('viol',B_CT2,lo(h,-12,-14)); add('sao',B_CT2,lo([x for x in h if x[0]>=48],-12,-28))
# cao trào 2: cùng thang âm nhưng sang Fa trưởng, đúng dáng gốc của "Đường Anh Hùng", rồi leo Si giáng, Đô, Rê trưởng
HERO2=[('F4',4.5),('G4',1.5),('A4',6),('D5',3),('C5',3),('A4',1.5),('G4',1.5),('A4',3),('F4',3),('A4',3),('C5',6),('D5',9),('C5',1.5),('D5',1.5),
       ('F5',3),('D5',1.5),('C5',1.5),('D5',3),('A4',3),('C5',4.5),('D5',1.5),('C5',6),('D5',4.5),('F5',1.5),('F5',6),('E5',4.5),('G5',1.5),('G5',6),('A5',23.4)]
h2=seq(HERO2,120); low2=[x if m(x[2])<=77 else (x[0],x[1],m(x[2])-12,x[3]) for x in h2]
add('brass',B_CB,low2); add('trumpet',B_CB,h2,-2); add('trom',B_CB,lo(low2,12,-6)); add('horn',B_CB,lo(low2,0,-2)); add('viol',B_CB,lo(low2,-12,-10)); add('sao',B_CB,lo([x for x in low2 if x[0]<96],-12,-30))
HB2=[['F2','F2'],['Bb1','F2'],['D2','F2'],['Bb1','Bb1'],['Bb1','D2'],['F2','C2'],['Bb1','Bb1'],['C2','C2'],['D2','D2'],['D2','D2']]
CH.update(D2=['D3','A3','D4','F4','A4'],Dt=['D3','A3','D4','Gb4','A4'])
for sec,(st0,hb) in enumerate(((B_CT2,[list(x[0]) for x in HB]),(B_CB,HB2))):
    for b,rs in enumerate(hb):
        big=sec*4
        for j,r in enumerate(rs):
            k='Dt' if sec and b>=8 else r[:-1]; c=CH[k] if sec else {'C':['C3','G3','C4','D4','G4'],'Bb':['Bb2','F3','D4','F4']}.get(k,CH[k])   # ở Rê thứ bỏ nốt Mi và Si giáng cao, kẻo chạm giai điệu
            add('basses',st0+b,[(j*6+x,y,r,v+big) for x,y,v in((0,1.6,114),(2,.8,84),(3,1.6,102),(5,.8,92))]); add('basses',st0+b,[(j*6,5.9,m(r)+12,92+big)])
            add('nend',st0+b,[(j*6,6.5,n,98+big) for n in c]); add('choir',st0+b,[(j*6,6.5,n,88+big) for n in c[-3:]]); add('tuba',st0+b,[(j*6,5.8,m(r)+12,100+big)])
            add('cello',st0+b,[(j*6+i,.85,[c[0],c[1],c[2],c[3],c[2],c[1]][i],96+big+(12 if i%3==0 else 0)) for i in range(6)])
# đáp kèn cor ở hai ô Rê trưởng cuối
add('horn',B_CB+8,seq([('D4',1.5),('A4',1.5),('D5',3),('A4',1.5),('D5',1.5),('Gb5',3),('D5',11)],112)); add('trom',B_CB+8,[(i*3,1.2,n,108) for i,n in enumerate(['D3','D3','A3','D3','D3','A3','D3'])])
# kết: trống dồn liền theo nốt ngân, rồi một nhát búa
add('nend',B_END,[(0,12.4,n,108) for n in('D3','A3','D4','Gb4','A4')]); add('horn',B_END,[(0,6,'D4',104),(6,3,'E4',110),(9,3,'Gb4',116)]); add('trom',B_END,[(i*1.5,1,'D3',92+i*4) for i in range(8)]); add('choir',B_END,[(0,12.4,n,104) for n in('D4','Gb4','A4')]); add('tuba',B_END,[(0,11.8,'D2',112)]); add('brass',B_END,[(6,5.8,'A4',104),(6,5.8,'D4',100)]); add('basses',B_END,[(i*1.5,.8,'D2',84+i*5) for i in range(8)])
run(B_END,6,['D4','E4','Gb4','A4','B4','D5','E5','Gb5','A5','B5','Db6','D6'],76,118)
for st,ns,v in(('brass',['D4','A4','D5'],124),('trom',['D3','A3'],122),('tuba',['D2'],120),('basses',['D1','D2'],124),('nend',['D3','A3','D4','Gb4','A4','D5'],112),('horn',['D4','A4'],120),('choir',['D4','Gb4','A4'],104)): add(st,B_END+1,[(0,5,n,v) for n in ns])
# trống: mỗi đoạn dày hơn đoạn trước, và đều lấy đà bằng nửa ô dồn
TK=lambda b,l:add('taiko',b,l)
def don(b,v0,v1,n=8): TK(b,[(6+i*6/n,.6,43 if i%2 else 40,int(v0+(v1-v0)*i/n)) for i in range(n)])
for b in range(2,B_CL): TK(b,[(0,2,40,40+b*8)])
for b in range(B_CL,B_NC): TK(b,[(0,2,40,82),(6,2,40,66),(9,1,43,48),(10,1,43,54)])
for b in range(B_NC,B_CT): TK(b,[(0,2,38,98),(4.5,1,43,84),(6,1,40,70),(9,1,43,72),(10.5,1,43,76)])
for b in range(B_CT,B_NV): TK(b,[(0,2,40,72+(b-B_CT)*4),(6,2,40,58+(b-B_CT)*6)])
for b in range(B_NV,B_DL): TK(b,[(0,2,38,102),(3,1,43,72),(5,1,43,82),(6,2,40,84),(8,1,43,82),(11,1,43,78)])
for b in range(B_DL,B_CH): TK(b,[(0,2,40,86-(b-B_DL)*3),(6,2,40,70)])
for i,b in enumerate(range(B_CH,B_CT2)): TK(b,[(0,2,38,90+i*4),(3,1,43,60+i*6),(5,1,43,58+i*6),(6,2,40,78+i*5)]+([] if b==B_CT2-1 else [(9,1,43,66+i*5),(10,1,43,68+i*5),(11,1,43,74+i*5)]))
for b,v0,v1 in((B_CL-1,40,72),(B_NC-1,56,88),(B_NV-1,54,92),(B_CH-1,54,86),(B_CH+3,70,100)): don(b,v0,v1,6)
don(B_CT2-1,72,122,12); don(B_CB-1,86,124,8)
for b in range(B_CT2,B_CB+10):
    big=b>=B_CB; TK(b,[(0,2,36,124),(2,1,43,86),(3,1,43,98),(5,1,43,94),(6,2,38,118),(8,1,43,92),(9,1,45,102),(10,1,45,92),(11,1,45,104)]); add('timp',b,[(0,3,38 if b%2==0 else 41,112),(3,1.5,45,84),(6,3,45,100),(9,1,38,90),(10,1,38,84),(11,1,45,96)])
    add('hanh',b,[(0,.5,38,96),(1,.3,38,44),(2,.3,38,58),(3,.5,38,82),(4,.3,38,46),(5,.3,38,64),(6,.5,38,94),(7,.3,38,46),(8,.3,38,60),(9,.5,38,84),(9.5,.3,38,56),(10,.5,38,72),(10.5,.3,38,58),(11,.5,38,78),(11.5,.3,38,64)],4 if big else 0)
for i,b in enumerate(range(B_CH+4,B_CT2)): add('hanh',b,[(p,.4,38,40+i*10+(24 if p%3==0 else 0)) for p in(0,2,3,5,6,8,9,10,11)])
TK(B_END,[(i*.75,.6,38 if i%4==0 else 43,84+i*2+(14 if i%4==0 else 0)) for i in range(16)]); TK(B_END+1,[(0,3,36,127),(0,3,38,126)]); add('timp',B_END,[(i*.5,.5,38,50+i*3) for i in range(24)]); add('timp',B_END+1,[(0,5,38,124)])
for b,v in((B_CT2,112),(B_CT2+4,96),(B_CB,120),(B_CB+4,104),(B_CB+8,120),(B_END+1,122)): add('cym',b,[(0,8,49,v)])
PRG=dict(cello=(48,0),horn=(60,0),trom=(57,0),basses=(43,0),snare=(48,128),sao=(75,0),str=(48,0),bass=(43,0),brass=(61,0),trumpet=(56,0),choir=(52,0),taiko=(116,0),timp=(47,0),dn=(43,0),trung=(12,0),nend=(48,0),viol=(48,0),chay=(48,0),tuba=(58,0),hanh=(48,128),cym=(48,128))
#           âm lượng, lệch trái phải, vang, lọc cao
MIX=dict(cello=(.95,-.35,.28,4200),horn=(1.0,-.2,.45,3400),trom=(.62,.3,.34,3400),basses=(.95,.2,.2,2600),snare=(.55,.1,.3,4200),sao=(.85,.18,.5,5200),str=(.62,0,.45,4200),bass=(.8,.1,.2,2000),brass=(.62,.12,.42,3800),trumpet=(.34,.25,.45,3600),choir=(.36,0,.6,3200),taiko=(1.15,0,.32,3800),timp=(.85,-.1,.35,3000),dn=(.8,0,.4,900),trung=(.95,-.12,.35,4200),
  nend=(.6,0,.5,3800),viol=(.5,-.28,.45,4600),chay=(.5,-.2,.45,4600),tuba=(.8,.15,.3,2200),hanh=(.6,.08,.32,3800),cym=(.6,.1,.5,4600),
  tranh=(.36,-.4,.35,4800),bau=(.5,.3,.45,3800),com=(.8,.35,.25,4200),de=(1.0,.05,.42,5000),pis=(1.0,-.15,.22,2600),hoi=(1.0,.25,.4,5200),tick=(.5,.45,.25,4200),cong=(1.0,0,.6,2200),nen=(1.0,0,.3,500))
# mỗi tầng được đặt đúng độ lớn (dB) ở đoạn chính của nó
MUC=dict(cello=(4,8,-25),horn=(32,40,-18.5),trom=(32,40,-18.5),basses=(32,40,-18.5),snare=(8,12,-32),sao=(12,16,-20.5),nend=(32,40,-20.5),viol=(32,40,-24),chay=(31,32,-23),tuba=(32,40,-23),trung=(20,24,-21.5),bass=(20,24,-23),brass=(32,40,-17.5),trumpet=(40,50,-21.5),choir=(32,40,-24),
  taiko=(32,40,-18),timp=(32,40,-23),hanh=(32,40,-28),cym=(32,34,-29),de=(20,24,-25),pis=(8,12,-31),hoi=(8,12,-35),tick=(4,8,-39),cong=(32,40,-28),nen=(0,4,-30),dn=(0,4,-31),tranh=(16,20,-24.5),bau=(16,20,-21.5),com=(16,20,-26.5))
LEN=int((BARS*BAR+2.5)*SR)
def stem(name,ev):
    prg,bank=PRG[name]; ch=9 if bank else 0; mf=mido.MidiFile(ticks_per_beat=480); tr=mido.MidiTrack(); mf.tracks.append(tr); tr.append(mido.MetaMessage('set_tempo',tempo=500000)); msgs=[(0,0,mido.Message('program_change',program=prg,channel=ch)),(0,0,mido.Message('control_change',control=7,value=112,channel=ch))]
    slow=name in('nend','viol','tuba','choir','horn','brass','sao','trumpet')
    for a,d,n,v in ev:
        t0=max(0,a*P-(.06 if name in('nend','choir') else .025 if slow else 0)+rng.normal(0,.0045)); t1=t0+d*P*(.98 if slow else .92); v=int(np.clip(v+rng.normal(0,3),1,127))
        msgs+=[(t0,2,mido.Message('note_on',note=n,velocity=v,channel=ch)),(t1,1,mido.Message('note_off',note=n,velocity=0,channel=ch))]
    msgs.sort(key=lambda x:(x[0],x[1])); last=0
    for t,_,g in msgs: k=int(t*960); tr.append(g.copy(time=k-last)); last=k
    mf.save(f"tang/{name}.mid"); subprocess.run(["fluidsynth","-ni","-R","0","-C","0","-g","0.5","-r",str(SR),"-F",f"tang/{name}.wav",SF,f"tang/{name}.mid"],check=True,capture_output=True)
    w=wave.open(f"tang/{name}.wav"); x=np.frombuffer(w.readframes(w.getnframes()),np.int16).reshape(-1,2).mean(1)/32768; o=np.zeros(LEN); k=min(LEN,len(x)); o[:k]=x[:k]; return o
# ---- tiếng tự dựng
def put(buf,t,x,g=1.):
    i=int(t*SR); k=min(len(x),LEN-i)
    if k>0 and i>=0: buf[i:i+k]+=x[:k]*g
bp=lambda x,a,b,o=2:sosfilt(butter(o,[a,b],'band',fs=SR,output='sos'),x)
lp=lambda x,f,o=2:sosfilt(butter(o,f,'low',fs=SR,output='sos'),x)
def anvil(v,f=587.33,dur=1.6,heavy=True,ring=.35):   # ring: ngân bao lâu; búa thường gõ gọn, chỉ vài nhát lớn mới để ngân
    t=np.arange(int(dur*SR))/SR; o=np.zeros_like(t)
    for r,a,d in((.5,.35,.5),(1,.7,.62),(1.506,.6,.42),(2.03,.5,.3),(2.74,.4,.22),(3.76,.2,.12),(5.1,.08,.07)): o+=a*np.sin(2*np.pi*f*r*t+rng.uniform(0,6))*np.exp(-t/(d*ring)/(1 if heavy else .6))
    n=bp(rng.normal(size=len(t)),700,3600)*np.exp(-t/.014)*1.9
    if heavy: o=o*.5+np.sin(2*np.pi*(62*t+22*(1-np.exp(-t*26))/26*3))*np.exp(-t/.16)*1.7
    return (o+n)*v*np.minimum(1,t/.0012)
def piston(v,out):
    t=np.arange(int(.42*SR))/SR; n=rng.normal(size=len(t))
    a=bp(n,140,620)*np.exp(-t/.07)*2.2+bp(n,700,2100)*np.exp(-t/.035)*.5; b=bp(n,300,1500)*np.sin(np.pi*np.minimum(1,t/.3))**2*.5
    return (b if out else a+np.sin(2*np.pi*70*t)*np.exp(-t/.06)*.5)*v
def steam(v,dur=1.8,rise=.05):
    t=np.arange(int(dur*SR))/SR; e=np.minimum(1,t/rise)*np.exp(-np.maximum(0,t-rise)/(dur*.28)); return bp(rng.normal(size=len(t)),900,4600,1)*e*v
def gong(v,f=73.4,dur=7):
    t=np.arange(int(dur*SR))/SR; o=0
    for r,a,d in((1,1,3.2),(1.48,.5,2.4),(2.02,.6,2.0),(2.71,.35,1.3),(3.3,.25,.9),(4.18,.18,.6)): o=o+a*np.sin(2*np.pi*f*r*t*(1+.0008*np.sin(2*np.pi*.9*t))+rng.uniform(0,6))*np.exp(-t/d)*(1-np.exp(-t/(.012*r)))
    return o*v
def tranh(n,v,dur,bend=0):
    f=440*2**((n-69)/12); K=int(SR/f-.5); L=int((dur+.9)*SR); x=np.zeros(L); w=rng.uniform(-1,1,K); w=lfilter([.35,.4,.25],[1],w); w-=np.roll(w,-max(1,K//6))*.6; x[:K]=w; a=np.zeros(K+2); a[0]=1; rho=.9968 if n<70 else .9978; a[K]=-.55*rho; a[K+1]=-.45*rho; y=lfilter([1],a,x)
    tt=np.arange(L)/SR; r=f/(SR/(K+.45))*2**(-bend/12*np.exp(-np.maximum(0,tt-.05)/.05)); y=np.interp(np.cumsum(r)-1,np.arange(L),y)   # chỉnh đúng cao độ, kèm luyến
    e=np.minimum(1,np.arange(L)/60)*np.clip((L-np.arange(L))/(.25*SR),0,1); return y*e*v
def bau(n,v,dur,frm):
    L=int((dur+.5)*SR); t=np.arange(L)/SR; p=n+(frm-n)*np.exp(-np.maximum(0,t-.03)/.11)+np.where(t>.35,.32*np.sin(2*np.pi*5.4*t)*np.minimum(1,(t-.35)/.5),0); ph=2*np.pi*np.cumsum(440*2**((p-69)/12))/SR
    return sum(a*np.sin(k*ph) for k,a in((1,1),(2,.42),(3,.16),(4,.07)))*np.minimum(1,t/.012)*np.exp(-t/(dur*.9+.35))*np.clip((L-np.arange(L))/(.2*SR),0,1)*v
S={k:np.zeros(LEN) for k in('de','pis','hoi','tick','cong','nen','tranh','bau','com')}
T=lambda bar,p=0:(bar*12+p)*P
# búa: có từ ô đầu tới nhát cuối
for b in range(B_END):
    v=np.interp(b,[0,B_CL,B_NC,B_CT,B_CT+2,B_NV,B_DL-1,B_DL,B_CH-1,B_CH,B_CT2,B_CB,B_END],[.45,.55,.6,.45,.42,.55,.6,.8,.85,.62,.95,1.0,1.0])
    put(S['de'],T(b,0),anvil(v,ring=1.1 if b in(0,B_CL,B_CT2,B_CB) or B_DL<=b<B_CH else .35))
    if b>=2: put(S['de'],T(b,6),anvil(v*.8,f=440))
    if b>=B_CL: 
        for p,q in((9,.3),(10,.18)): put(S['de'],T(b,p),anvil(v*q,f=880,dur=.6,heavy=False))
for p in range(0,12,2): put(S['de'],T(B_END,p),anvil(.6+.05*p,f=587.33))
put(S['de'],T(B_END+1),anvil(1.8,f=293.66,dur=4.5,ring=2.2)); put(S['de'],T(B_END+1),anvil(1.0,dur=3.5,ring=1.6))
for b in range(1,B_END+1):
    v=np.interp(b,[1,B_CL,B_NC,B_CT,B_NV,B_DL,B_CH,B_CT2,B_END],[.2,.4,.44,.28,.4,.36,.4,.5,.5])
    for i in range(4): put(S['pis'],T(b,i*3),piston(v*(1 if i%2==0 else .8),i%2==1))
    if b>=B_CL:
        q=np.interp(b,[B_CL,B_NC,B_CT,B_NV,B_CH],[1,.7,.35,.5,.6])
        for i in range(11): put(S['tick'],T(b,i),bp(rng.normal(size=2600),1100,3400)*np.exp(-np.arange(2600)/300)*(.5 if i%3 else .8)*q)
# hơi nước dâng lên rồi tan vào đầu đoạn sau, thay cho tiếng xả đột ngột ở chỗ nối
def dang(b,v,n=9):
    d=n*P; put(S['hoi'],T(b)-d,steam(v,d*1.9,d))
put(S['hoi'],T(0),steam(.2,2.2,.5))
for b,v in((B_CL,.2),(B_NC,.24),(B_CT,.2),(B_NV,.26),(B_DL,.2),(B_CH,.24),(B_CH+4,.3),(B_CB,.46),(B_CB+8,.4)): dang(b,v)
dang(B_CT2,.6,18); dang(B_END+1,.55,14); put(S['hoi'],T(B_END+1,8),steam(.3,3.5,.6))
for b,v in((0,.45),(B_DL,.4),(B_CT2,.8),(B_CB,.8),(B_CB+8,.8),(B_END+1,1.0)): put(S['cong'],T(b),gong(v))
t=np.arange(LEN)/SR; dr=sum(a*np.sin(2*np.pi*f*t+k) for k,(f,a) in enumerate(((36.7,.9),(73.4,.6),(73.9,.4),(110.1,.25)))); S['nen']+=dr*(.5+.12*np.sin(2*np.pi*t/9))*np.interp(t,[0,3,T(B_CL),T(B_CH),T(B_CT2),T(B_END+1),T(B_END+1)+5],[0,.3,.22,.24,.16,.2,0])
prev=None
for a,d,n,v in E.pop('tranh'): put(S['tranh'],a*P+rng.normal(0,.004),tranh(n,(v/100)**1.4,d*P,2 if v>88 else 0))
for a,d,n,v in E.pop('bau'): put(S['bau'],a*P,bau(n,(v/100)**1.4*.8,d*P,n-2 if prev is None or abs(prev-n)>5 else prev)); prev=n
PRG['com']=(117,0)
st={k:stem(k,v) for k,v in E.items() if k!='com'}; S['com']=stem('com',E['com']); st.update(S)
# diễn tấu: các tầng dài thở theo đoạn
def env(pts): return np.interp(t,[T(b) for b,_ in pts],[g for _,g in pts])
st['dn']*=env([(0,0),(3,1),(4,1),(4.5,.6)])
ir_t=np.arange(int(3.2*SR))/SR; ir=np.stack([lp(np.random.default_rng(s).normal(size=len(ir_t)),3200,1)*np.exp(-ir_t/.62)*(1-np.exp(-ir_t/.018)) for s in(3,4)]); ir/=np.sqrt((ir**2).sum(1,keepdims=True))
dry=np.zeros((2,LEN)); wet=np.zeros((2,LEN)); lev={}
for k,x in st.items():
    g,pan,rv,hf=MIX[k]; x=lp(x,hf)*g
    b0,b1,tg=MUC[k]; w=x[int(T(b0)*SR):int(T(b1)*SR)]; x=x*10**(tg/20)/(np.sqrt(np.mean(w**2))+1e-9)
    if k not in('basses','bass','dn','nen','taiko','timp','cong','de','pis'): x=sosfilt(butter(2,110,'high',fs=SR,output='sos'),x)
    a=(pan+1)*np.pi/4; y=np.stack([x*np.cos(a),x*np.sin(a)])*1.2; dry+=y; wet+=y*rv; lev[k]=x
wet=np.stack([fftconvolve(wet[c],ir[c])[:LEN] for c in(0,1)]); 
# cả bài lớn dần đều, không có bậc thềm ở chỗ nối
G=env([(0,1),(B_CL,1),(B_NC,.98),(B_CT,1.05),(B_NV,.95),(B_DL,1.1),(B_CH,1.02),(B_CH+4,.86),(B_CT2-1,.88),(B_CT2,1),(B_CB,1.1),(B_END,1.12),(B_END+1,1.2)]); dry*=G; wet*=G; mix=dry+wet*.9
if '--muc' in sys.argv:
    secs=[('mo',0,4),('CL',4,8),('NC',8,12),('CT',12,16),('NV',16,20),('DL',20,24),('ch1',24,28),('ch2',28,32),('caoA',32,40),('caoB',40,50),('ket',50,52)]
    print('tang   '+' '.join(f'{s[0]:>7}' for s in secs))
    for k,x in lev.items(): print(f'{k:7}'+' '.join(f"{20*np.log10(np.sqrt(np.mean(x[int(T(a)*SR):int(T(b)*SR)]**2))+1e-6):7.1f}" for _,a,b in secs))
mix=sosfilt(butter(2,28,'high',fs=SR,output='sos'),mix,axis=1)
# nén nhẹ rồi chặn đỉnh
r=np.sqrt(lfilter([1-np.exp(-1/(.12*SR))],[1,-np.exp(-1/(.12*SR))],(mix**2).mean(0))+1e-9); th=.16; mix*=np.minimum(1,(th/np.maximum(r,th))**.3); mix*=10**(-14.5/20)/np.sqrt(np.mean(mix[:,int(T(40)*SR):int(T(50)*SR)]**2)); mix=np.where(np.abs(mix)>.6,np.sign(mix)*(.6+.32*np.tanh((np.abs(mix)-.6)/.32)),mix)
f=np.clip((LEN/SR-t)/3,0,1); mix*=f
mix*=10**(-6/20)   # as loud as the other pieces of the menu
z=int(.1*SR); out=np.concatenate([np.zeros((2,z)),mix,mix[:,:int(.5*SR)]],axis=1); open('tang/mix.f32','wb').write(out.T.astype('<f4').tobytes())
f=os.path.join(HERE,"../assets/audio/music/gong.mp3"); subprocess.run(["ffmpeg","-v","error","-y","-f","f32le","-ar",str(SR),"-ac","2","-i","tang/mix.f32","-ar","24000","-c:a","libmp3lame","-b:a","48k","-joint_stereo","1","-map_metadata","-1","-metadata","title=Path of Heroes: Before the Shackle Closes","-metadata","copyright=(c) 2026 Do Thien An",f],check=True); print(f"{LEN/SR:.2f} s, {os.path.getsize(f)//1024} KB")
