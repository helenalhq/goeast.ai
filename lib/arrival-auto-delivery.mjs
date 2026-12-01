import { createHash, randomUUID } from "node:crypto";

const mimeSignatures = {
  pdf: Buffer.from("%PDF-"),
  png: Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
};
const MAX_BYTES = 4_000_000;
const table = "arrival_auto_preview.jobs";

function checkedFile(entry, type) {
  const sig = mimeSignatures[type];
  if (!entry || !Buffer.isBuffer(entry.data) || entry.data.length <= sig.length ||
      entry.data.length > MAX_BYTES || !entry.data.subarray(0, sig.length).equals(sig) ||
      createHash("sha256").update(entry.data).digest("hex") !== entry.sha256) {
    throw new Error("Missing, oversized or invalid " + type + " artifact");
  }
  return entry;
}

/** QA-only. Pass a trusted DB client, authenticated owner and server clock;
 * do not construct inputs from client JSON or wire to the live payment handler. */
export class ArrivalDelivery {
  constructor(db, environment) {
    if (environment !== "preview" || process.env.VERCEL_ENV === "production") {
      throw new Error("Automatic delivery rehearsal is Preview-only");
    }
    this.db = db;
  }

  async enqueue({orderId, ownerId, eventId, paidAt, mode}) {
    if (mode !== "synthetic" || !ownerId || !eventId) throw new Error("Synthetic order required");
    const {rows} = await this.db.query(
      `insert into ${table} (order_id,owner_id,event_id,paid_at,deadline)
       values ($1,$2,$3,$4::timestamptz,$4::timestamptz + interval '30 minutes')
       on conflict do nothing returning order_id`, [orderId,ownerId,eventId,paidAt.toISOString()]);
    return rows.length === 1;
  }

  async status(orderId, ownerId) {
    const {rows:[row]} = await this.db.query(
      `select state, deadline from ${table} where order_id=$1 and owner_id=$2`, [orderId,ownerId]);
    return row ? {state:row.state, deadline:new Date(row.deadline).toISOString()} : null;
  }

  /** @param {Date} now @param {string|null} [onlyOrderId] */
  async claim(now,onlyOrderId=null) {
    const token = randomUUID();
    const {rows:[row]} = await this.db.query(
      `with next as (
         select order_id from ${table} where state='generating' and paid_at <= $1::timestamptz and deadline>$1
            and (lease_until is null or lease_until<=$1) and ($3::uuid is null or order_id=$3)
         order by paid_at,order_id limit 1 for update skip locked
       ) update ${table} as j set lease_token=$2, lease_until=least(j.deadline,$1::timestamptz+interval '5 minutes')
         from next where j.order_id=next.order_id returning j.order_id`, [now.toISOString(),token,onlyOrderId]);
    return row ? {orderId:row.order_id,token} : null;
  }

  async complete({orderId,token}, now, files) {
    const pdf = checkedFile(files?.pdf,"pdf"), png = checkedFile(files?.png,"png");
    const {rows} = await this.db.query(
      `update ${table} set state='completed',completed_at=$3,lease_until=null,lease_token=null,
           pdf=$4,pdf_sha=$5,png=$6,png_sha=$7,notice_state='pending'
       where order_id=$1 and lease_token=$2 and state='generating'
         and paid_at<=$3::timestamptz and deadline>$3 and lease_until>$3 returning order_id`,
      [orderId,token,now.toISOString(),pdf.data,pdf.sha256,png.data,png.sha256]);
    return rows.length === 1;
  }

  /** @param {Date} now @param {string|null} [onlyOrderId] */
  async expire(now,onlyOrderId=null) {
    const {rows} = await this.db.query(
      `update ${table} set state='timed_out',lease_until=null,lease_token=null
       where state='generating' and deadline<=$1 and ($2::uuid is null or order_id=$2) returning order_id`, [now.toISOString(),onlyOrderId]);
    return rows.length;
  }

  async deliveryOutcome(orderId) {
    const {rows:[row]}=await this.db.query(
      `select state, notice_receipt is not null as accepted from ${table} where order_id=$1 and left(event_id,5)='tran_'`,[orderId]);
    return row??null;
  }

  async readSettledQATrip(orderId) {
    const {rows:[row]}=await this.db.query(
      `select qa_trip from ${table} where order_id=$1 and state='generating' and left(event_id,5)='tran_'`,[orderId]);
    return row?.qa_trip??null;
  }

  /** @param {Date} now @param {string|null} [onlyOrderId] */
  async claimCompletionNotice(now,onlyOrderId=null) {
    return this.claimNotice(now,onlyOrderId,"completed");
  }

  /** @param {Date} now */
  async claimTimeoutNotice(now) {
    return this.claimNotice(now,null,"timed_out");
  }

  async claimNotice(now,onlyOrderId,state) {
    const token=randomUUID();
    const {rows:[row]}=await this.db.query(
      `with next as (
         select order_id from ${table}
         where state=$4 and qa_trip is not null and left(event_id,5)='tran_' and notice_receipt is null
           and ($3::uuid is null or order_id=$3)
           and (state<>'timed_out' or (deadline<=$1::timestamptz and deadline>$1::timestamptz-interval '20 hours'))
           and (notice_retry_after is null or notice_retry_after<=$1::timestamptz)
           and (notice_first_attempt is null or notice_first_attempt>$1::timestamptz-interval '20 hours')
         order by deadline,order_id limit 1 for update skip locked
       ) update ${table} as j set notice_token=$2,notice_retry_after=$1::timestamptz+interval '1 minute',
          notice_first_attempt=coalesce(j.notice_first_attempt,$1)
       from next where j.order_id=next.order_id returning j.order_id,j.deadline`,[now.toISOString(),token,onlyOrderId,state]);
    return row?{orderId:row.order_id,token,deadline:row.deadline}:null;
  }

  async recordCompletionNotice({orderId,token},receipt,now) {
    return this.recordNotice({orderId,token},receipt,now,"completed");
  }

  async recordTimeoutNotice(claim,receipt,now) {
    return this.recordNotice(claim,receipt,now,"timed_out");
  }

  async recordNotice({orderId,token},receipt,now,state) {
    const {rows}=await this.db.query(
      `update ${table} set notice_token=null,notice_receipt=$3::uuid,
         notice_accepted_at=case when $3::uuid is not null then $4::timestamptz end
       where order_id=$1 and notice_token=$2 and state=$5 and notice_receipt is null returning order_id`,
        [orderId,token,receipt,now.toISOString(),state]);
    return rows.length===1;
  }

  async download(orderId, ownerId, type) {
    if (type !== "pdf" && type !== "png") throw new Error("Unsupported attachment format");
    const {rows:[row]} = await this.db.query(
      `select ${type} as content, ${type}_sha as digest from ${table}
       where order_id=$1 and owner_id=$2 and state='completed'`,[orderId,ownerId]);
    return row ? checkedFile({data:Buffer.from(row.content),sha256:row.digest},type).data : null;
  }
}
