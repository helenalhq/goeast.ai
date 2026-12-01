"""Render source-grounded, private QA examples. This is deliberately not an online evidence adapter."""
import importlib.util
import json
import subprocess
import sys
from pathlib import Path

HERE=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location("arrival_render",HERE/"render-arrival-order.py")
renderer=importlib.util.module_from_spec(spec)
spec.loader.exec_module(renderer)

PUDONG_HOTEL=("DoubleTree by Hilton Shanghai - Pudong","889 Yanggao South Road, Pudong, Shanghai 200127",
              "上海市浦东新区杨高南路889号","请带我去上海东锦江希尔顿逸林酒店","+86 21 5050 4888")
PEK_HOTEL=("JW Marriott Hotel Beijing Central","18 Xuanwumenwai Street, Xicheng, Beijing 100052",
           "北京市西城区宣武门外大街18号","请带我去北京粤财JW万豪酒店","+86 10 6391 6666")
CAN_HOTEL=("Hilton Guangzhou Baiyun Airport","18 Yunlv Street, Baiyun, Guangzhou 510470",
           "广州市白云区云旅街18号","请带我去广州白云机场希尔顿酒店","+86 20 3656 8888")
HILTON_PVG="https://www.hilton.com/zh-hans/hotels/shaspdi-doubletree-shanghai-pudong/"
HILTON_CAN="https://www.hilton.com/zh-hans/hotels/canyphi-hilton-guangzhou-baiyun-airport/"
ANA="https://www.ana.co.jp/fs/int/en/result.html?mode=0&flightNumber={}&isArrived=D&requestDate={}&wayToMonth=&wayToDay="
CHECKED="2026-12-01"
def src(kind,name,url,finding):
    return dict(kind=kind,name=name,url=url,checked=CHECKED,finding=finding)
def flight(no,dep,dest,arr):
    return src("flight",f"ANA dated status NH{no}",ANA.format(no,dep),f"Estimated arrival to {dest} on Dec 2 at {arr} local. The status table did not supply an arrival terminal.")
def case(code,no,time,terminal,hotel,decision,steps,sources,check):
    return dict(airport=code,no=no,time=time,terminal=terminal,hotel=hotel,decision=decision,steps=steps,sources=sources,check=check)
CASES=[
    case("PVG","967","01:15","T2",PUDONG_HOTEL,"After a 01:15 scheduled arrival, use the airport's official T2 taxi queue; do not build your plan around a rail connection.",
      ["After baggage reclaim and customs, follow the official Taxi signs from the Level 2 international arrivals hall down to Level 1.",
       "Use the official taxi queue outside Arrivals Door 26. The airport lists 24-hour operation; a queue or temporary change is still possible.",
       "Show the saved card for 889 Yanggao South Road. Confirm payment before departure and keep your hotel phone number accessible."],
      [flight("967","20261201","Shanghai Pudong","01:15"),
       src("flight","ANA Pudong arrivals guide","https://cad.www.ana.co.jp/en/jp/guide/prepare/airport-guide/international/pvg.html","ANA-operated arrivals use Pudong T2. Recheck your terminal when you land."),
       src("transport","Shanghai Airport official taxi guide","https://www.shairport.com/pudong/czc/","T2 official pickup outside Arrivals Door 26; listed 24 hours. This is not real-time vehicle availability."),
       src("transport","Shanghai municipal arrivals walkthrough","https://japanese.shanghai.gov.cn/ja-Transportation/20261120/dde6915a9fae442092c99119c57710f0.html","International arrivals Level 2, elevator to Level 1, then exit Door 26."),
       src("hotel","Hilton official Pudong hotel page",HILTON_PVG,"Exact branch, 889 Yanggao South Road and local front desk number.")],
      "Door 26"),
    case("SHA","969","12:25","T1",PUDONG_HOTEL,"Daytime example: the published Hongqiao T1 taxi stand is the app-free option. The destination hotel is in Pudong, not at the arrival airport.",
      ["After immigration, baggage and customs, stay at Hongqiao T1; do not follow Pudong airport transfer signs.",
       "At the arrivals meeting hall, follow the taxi signs to the official queue outside Door 1. Ask staff if the pickup point has moved.",
       "Show the card for the Pudong hotel at 889 Yanggao South Road. It is a cross-city ride; confirm the destination and payment before boarding."],
      [flight("969","20261202","Shanghai Hongqiao","12:25"),
       src("flight","ANA Hongqiao arrivals guide","https://www.ana.co.jp/en/us/travel-information/airport-and-city-info/shanghai-hongqiao/","ANA-operated arrivals use Hongqiao T1."),
       src("transport","Shanghai Airport Hongqiao official taxi guide","https://www.shairport.com/hongqiao/czc/index.html","The T1 arrivals meeting hall taxi pickup is outside Door 1; this page does not establish staffed hours."),
       src("hotel","Hilton official Pudong hotel page",HILTON_PVG,"Exact Pudong branch, 889 Yanggao South Road, not a Hongqiao hotel.")],
      "Door 1"),
    case("PEK","961","12:15","T3",PEK_HOTEL,"Daytime example: start in the international T3E concourse, then use the B1 signed T3 taxi queue after customs.",
      ["Follow ANA and airport instructions through arrivals. Take the T3E to T3C people mover as directed, then collect bags and clear customs.",
       "In the public T3 arrivals building, follow Taxi signs to B1. Do not go to the separate T2 taxi pickup.",
       "Show the saved card for the Beijing Central JW Marriott on Xuanwumenwai Street. Do not substitute the similarly named Chaoyang property."],
      [flight("961","20261202","Beijing Capital","12:15"),
       src("flight","ANA Beijing Capital arrivals guide","https://www.ana.co.jp/en/au/travel-information/airport-and-city-info/beijing/","ANA-operated arrivals use Terminal 3E of Beijing Capital."),
       src("transport","Beijing Capital Airport taxi guide","https://www.bcia.com.cn/czc.html","T3 pickup is at B1; listed dispatch phone 010-64558892, not verified live queue availability."),
       src("hotel","Marriott official Beijing Central hotel","https://www.marriott.com/en-us/hotels/bjsjc-jw-marriott-hotel-beijing-central/overview/","Exact Central property, 18 Xuanwumenwai Street and phone."),
       src("hotel","Beijing tourism hotel listing","https://s.visitbeijing.com.cn/index.php/gallery/26479","Chinese hotel name and Xuanwumenwai Street number match the Marriott listing.")],
      "B1"),
    case("CAN","923","13:50","T3",CAN_HOTEL,"The hotel lists a direct T3 connection. Use it if open; ask airport staff if the corridor is closed or unclear.",
      ["After baggage and customs, remain at Guangzhou Baiyun T3. Check airport signs for the hotel connection.",
       "The hotel lists a direct corridor to T3. If the corridor is closed or signs are unclear, ask an airport service desk to contact reception.",
       "Show the card for the airport Hilton at No. 18 on the Chinese card, not the Tianhe Hilton or the airport Hilton Garden Inn. Do not assume a shuttle departure time."],
      [flight("923","20261202","Guangzhou Baiyun","13:50"),
       src("flight","ANA Guangzhou arrivals guide","https://www.ana.co.jp/en/jp/guide/prepare/airport-guide/international/can.html","ANA-operated arrivals use Terminal 3."),
       src("transport","Hilton official T3 corridor and location",HILTON_CAN+"hotel-location/","The hotel lists a direct corridor through T3. Corridor hours/accessibility were not separately verified."),
       src("hotel","Hilton official airport property",HILTON_CAN,"Specific property and front-desk phone."),
       src("hotel","Hilton Simplified Chinese location","https://www.hilton.com.cn/zh-CN/hotels/canyphi-hilton-guangzhou-baiyun-airport","The Chinese listing confirms No. 18 Yunlv Street and 3656 8888. The adjacent Garden Inn shares the street address, not the name or phone.")],
      "direct corridor"),
]
def recipe(c,idx):
    h,adr,cn,prompt,phone=c["hotel"]
    trip=dict(date="2026-12-02",flight="NH"+c["no"],hotel=h,terminal=c["terminal"],localTime=c["time"],preferences=["no_mobile_data","no_mobile_payments","extra_luggage"])
    if c["airport"]!="PVG":trip["airport"]=c["airport"]
    return dict(orderId=f"f0a0000{idx}-0000-4000-8000-000000000000",version=1,purpose="qa",trip=trip,decision=c["decision"],steps=c["steps"],
      preferencePlans={"no_mobile_data":"Save the offline card and hotel phone before departure. You can show both without Wi-Fi.",
        "no_mobile_payments":"For a taxi, confirm how you can pay before boarding. Ask the airport service desk for help if needed.",
        "extra_luggage":"Allow extra time to collect bags. If you need a larger vehicle or luggage assistance, ask airport staff."},
      fallbacks=[dict(when="If your flight or terminal changes",action="Do not reuse the old pickup instructions. Check the arrival board and ask the official airport desk to confirm the new terminal."),
        dict(when="If pickup, signs or access differ on arrival",action="Ask a staffed airport desk to confirm the current pickup or to contact the exact hotel. Do not follow unmarked private drivers.")],
      checklist=["Save this plan and your address card before your flight.","Compare the hotel name and address to your own booking; no reservation has been verified.",
                 "Recheck the operating airline and arrival terminal before leaving."],
      boundary="INTERNAL QA EXAMPLE. Real public source references, hypothetical traveler. Not a booking, an availability guarantee or a paid report.",
      addressEnglish=adr,cnAddress=cn,cnPrompt=prompt,hotelPhone=phone,
      phrases=[dict(en="Where is the information desk?",zh="请问服务台在哪里？"),dict(en="Can I pay by card or cash?",zh="可以刷卡或付现金吗？")],sources=c["sources"])
def main():
    out=Path(sys.argv[1])
    out.mkdir()
    for i,c in enumerate(CASES,1):
        path=out/c["airport"]
        path.mkdir()
        qa=recipe(c,i)
        (path/"recipe.json").write_text(json.dumps(qa,ensure_ascii=False,indent=2)+"\n")
        renderer.render(qa,path)
        pdf=subprocess.check_output(["pdftotext",str(path/"report.pdf"),"-"],text=True)
        assert "QA EXAMPLE" in pdf and c["check"] in pdf and ("NH"+c["no"]) in pdf and "("+c["airport"]+")" in pdf
        if c["airport"]=="PVG":assert "Door 25" not in pdf
        if c["airport"]=="SHA":assert "Shanghai Hongqiao (SHA)" in pdf
        if c["airport"]=="CAN":
            assert qa["cnAddress"] == "广州市白云区云旅街18号"
            assert qa["cnPrompt"] == "请带我去广州白云机场希尔顿酒店"
            assert qa["hotelPhone"] == "+86 20 3656 8888"
        print(c["airport"]+": PDF and offline PNG generated, source and route assertions passed")
if __name__=="__main__":
    main()
