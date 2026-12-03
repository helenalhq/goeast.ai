-- GoEast dedicated Preview only; apply after evidence-settlement-can-v3.sql. No grants or backfill.
BEGIN;
CREATE OR REPLACE FUNCTION arrival_auto_preview.evidence_route_supported(trip jsonb, verified jsonb)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=pg_catalog AS $$
  SELECT coalesce(CASE trip->>'airport' WHEN 'PVG' THEN true WHEN 'PEK' THEN
    lower(btrim(trip->>'hotel')) IN ('hilton beijing capital airport','北京首都机场希尔顿酒店')
    AND verified->>'terminal'='T3'
    AND verified->>'localTime'=verified#>>'{arrivalEvidence,facts,localTime}'
    AND verified#>>'{arrivalEvidence,facts,airport}'='PEK'
    AND verified#>>'{arrivalEvidence,facts,terminal}'='T3'
    AND verified#>>'{arrivalEvidence,facts,date}'=trip->>'date'
    AND trip->>'date' IN ('2026-12-03','2026-12-04')
    AND verified#>>'{arrivalEvidence,facts,flight}'=trip->>'flight'
    AND (verified#>>'{arrivalEvidence,facts,localTime}') COLLATE "C"
      ~ '^(07:[3-5][0-9]|(0[89]|1[0-5]):[0-5][0-9]|16:[0-2][0-9])$'
    AND verified#>>'{arrivalEvidence,facts,hotelBranchId}'='hilton-bjscahi'
    AND verified#>>'{arrivalEvidence,facts,cnName}'='北京首都机场希尔顿酒店'
    AND verified#>>'{arrivalEvidence,facts,cnAddress}'='北京市首都机场三号航站楼三经路1号'
    AND verified#>>'{arrivalEvidence,facts,pickupId}'='pek-t3-b1-taxi'
    AND verified#>>'{arrivalEvidence,facts,hotelSource}'='https://www.hilton.com.cn/zh-cn/hotel/Beijing/hilton-beijing-capital-airport-BJSCAHI/maps-directions.html'
    AND verified#>>'{arrivalEvidence,facts,transportSource}'='https://www.bcia.com.cn/czc.html'
  WHEN 'CAN' THEN
    lower(btrim(trip->>'hotel')) IN ('crowne plaza guangzhou huadu','广州花都皇冠假日酒店')
    AND verified->>'terminal'='T3'
    AND verified->>'localTime'=verified#>>'{arrivalEvidence,facts,localTime}'
    AND verified#>>'{arrivalEvidence,facts,airport}'='CAN'
    AND verified#>>'{arrivalEvidence,facts,terminal}'='T3'
    AND trip->>'date'='2026-12-04'
    AND verified#>>'{arrivalEvidence,facts,date}'=trip->>'date'
    AND trip->>'flight'='NH923'
    AND verified#>>'{arrivalEvidence,facts,flight}'=trip->>'flight'
    AND (verified#>>'{arrivalEvidence,facts,localTime}') COLLATE "C"
      ~ '^(10:(4[5-9]|5[0-9])|1[1-9]:[0-5][0-9])$'
    AND CASE WHEN (verified#>>'{arrivalEvidence,facts,checkedAt}') COLLATE "C"
      ~ '^2026-12-0[23]T([01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9](\.[0-9]{1,3})?Z$'
      THEN (verified#>>'{arrivalEvidence,facts,checkedAt}')::timestamptz
        BETWEEN '2026-12-02T15:00:00Z'::timestamptz AND '2026-12-03T15:00:00Z'::timestamptz
      ELSE false END
    AND verified#>>'{arrivalEvidence,facts,hotelBranchId}'='ihg-guhgh'
    AND verified#>>'{arrivalEvidence,facts,cnName}'='广州花都皇冠假日酒店'
    AND verified#>>'{arrivalEvidence,facts,cnAddress}'='广东省广州市花都区迎宾大道189号'
    AND verified#>>'{arrivalEvidence,facts,pickupId}'='can-t3-intl-door-75-short-taxi'
    AND verified#>>'{arrivalEvidence,facts,hotelSource}'='https://www.ihg.com/crowneplaza/hotels/cn/zh/guangzhou/guhgh/hoteldetail/directions'
    AND verified#>>'{arrivalEvidence,facts,transportSource}'='https://news.southcn.com/node_414f7aecfc/f206c78395.shtml'
  WHEN 'CKG' THEN
    lower(btrim(trip->>'hotel')) IN ('ibis chongqing jiangbei airport shuanglong avenue hotel','宜必思重庆江北机场双龙大道酒店')
    AND verified->>'terminal'='T3'
    AND verified->>'localTime'=verified#>>'{arrivalEvidence,facts,localTime}'
    AND verified#>>'{arrivalEvidence,facts,airport}'='CKG'
    AND verified#>>'{arrivalEvidence,facts,terminal}'='T3'
    AND trip->>'date'='2026-12-04'
    AND verified#>>'{arrivalEvidence,facts,date}'=trip->>'date'
    AND trip->>'flight'='SQ818'
    AND verified#>>'{arrivalEvidence,facts,flight}'=trip->>'flight'
    AND (verified#>>'{arrivalEvidence,facts,localTime}') COLLATE "C"
      ~ '^(09:[3-5][0-9]|1[0-5]:[0-5][0-9])$'
    AND CASE WHEN (verified#>>'{arrivalEvidence,facts,checkedAt}') COLLATE "C"
      ~ '^2026-12-0[34]T([01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9](\.[0-9]{1,3})?Z$'
      THEN (verified#>>'{arrivalEvidence,facts,checkedAt}')::timestamptz
        BETWEEN '2026-12-03T06:00:00Z'::timestamptz AND '2026-12-03T16:00:00Z'::timestamptz
      ELSE false END
    AND verified#>>'{arrivalEvidence,facts,hotelBranchId}'='accor-b7l0'
    AND verified#>>'{arrivalEvidence,facts,cnName}'='宜必思重庆江北机场双龙大道酒店'
    AND verified#>>'{arrivalEvidence,facts,cnAddress}'='重庆市渝北区双龙大道60号1幢'
    AND verified#>>'{arrivalEvidence,facts,pickupId}'='ckg-t3a-gtc-l1-taxi'
    AND verified#>>'{arrivalEvidence,facts,hotelSource}'='https://all.accor.com/hotel/B7L0/index.zh.shtml'
    AND verified#>>'{arrivalEvidence,facts,transportSource}'='https://www.cqa.cn/upfiles/2020-11/20201124151627161.pdf'
  ELSE false END,false)
$$;
COMMIT;
