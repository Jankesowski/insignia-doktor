"""Generuje przykładowe pliki OBD (dane SYMULOWANE) do testów i demo.
Scenariusz: zimny start, termostat otwarty na stałe (płyn ~72°C) + nieszczelność doładowania."""
import math, random
random.seed(7)
rows=[]
T=1500  # s
for t in range(0,T,2):
    # fazy: 0-10 off (zapłon), 10-14 rozruch, potem jazda
    if t<10: rpm=0
    elif t<14: rpm=250
    else:
        phase=(t-14)%300
        base=1500+600*math.sin(t/37)
        rpm=base
        if t>900 and phase<20: rpm=1500+100*phase  # przyspieszenia
    speed=0 if t<60 else max(0,min(120,(rpm-800)/22+random.uniform(-3,3)))
    cool=min(72+random.uniform(-1,1), 8+t*0.12) if t>=14 else 8
    iat=12+random.uniform(-0.5,0.5)
    pedal=0 if t<14 else (85 if (t>900 and (t-14)%300<20) else 25+10*math.sin(t/20))
    des=101+(0 if t<14 else (pedal/100)*150+ (rpm-800)/40)
    act=des-(0 if pedal<70 else 35+random.uniform(-5,5))+random.uniform(-3,3)
    if t<14: act=des=101
    volt=12.35 if t<10 else (9.9 if t<14 else 14.1+random.uniform(-0.2,0.2))
    rail_des=0 if t<10 else (280 if t<14 else 350+pedal*15)
    rail=rail_des+random.uniform(-15,15) if t>=10 else 0
    egt1=10 if t<14 else min(450, 10+t*0.8+pedal*2)
    egt2=11 if t<14 else min(400, 9+t*0.7+pedal*1.5)
    rows.append(dict(t=t,rpm=round(rpm),speed=round(speed),cool=round(cool,1),iat=round(iat,1),pedal=round(pedal),des=round(des,1),act=round(act,1),volt=round(volt,2),rail=round(rail),rail_des=round(rail_des),egt1=round(egt1),egt2=round(egt2)))
# wide (Torque-like)
hdr=["Device Time","Engine RPM(rpm)","Speed (OBD)(km/h)","Engine Coolant Temperature(°C)","Intake Air Temperature(°C)","Accelerator PedalPosition D(%)","Turbo Boost Desired(kPa)","Intake Manifold Pressure(kPa)","Voltage (Control Module)(V)","Fuel Rail Pressure Desired(bar)","Fuel Rail Pressure(bar)","Exhaust Gas Temp Bank 1 Sensor 1(°C)","Exhaust Gas Temp Bank 1 Sensor 2(°C)"]
with open('samples/przyklad_log_torque.csv','w',encoding='utf-8') as f:
    f.write(",".join(hdr)+"\n")
    for r in rows:
        h,m,s=7+(r['t']//3600),(r['t']//60)%60,r['t']%60
        f.write(",".join(map(str,[f"03-gru-2026 {h:02d}:{m:02d}:{s:02d}.000",r['rpm'],r['speed'],r['cool'],r['iat'],r['pedal'],r['des'],r['act'],r['volt'],r['rail_des'],r['rail'],r['egt1'],r['egt2']]))+"\n")
# long (Car Scanner-like), decimal comma, semicolons
names=[("Obroty silnika","rpm","obr/min"),("Temperatura płynu chłodzącego","cool","°C"),("Ciśnienie doładowania zadane","des","kPa"),("Ciśnienie w kolektorze dolotowym","act","kPa"),("Napięcie modułu sterującego","volt","V"),("Pozycja pedału przyspieszenia","pedal","%")]
with open('samples/przyklad_log_carscanner.csv','w',encoding='utf-8') as f:
    f.write('"SECONDS";"PID";"VALUE";"UNITS"\n')
    for r in rows:
        for i,(n,k,u) in enumerate(names):
            tt=r['t']+i*0.11
            num=lambda x: str(x).replace('.', ',')
            f.write(f'"{num(round(tt,3))}";"{n}";"{num(r[k])}";"{u}"\n')
print(len(rows))
