// Every word of the report, in English and Simplified Chinese. This is fixed text chosen by
// the arbiter's codes. No model writes it, so both languages always give the same verdict.
import { lacksEvidence } from "./page.js";

const HOW_TO_CONFIRM_ZH = "请当面或拨打您原本就有的电话号码，向房东本人核实。";

/* ---- Fixed labels ---- */

const EN = {
  lang: "en",
  score: "out of 100", next: "What to do next", ask: "Ask the assistant to explain",
  evidence: "The evidence", checked: "What was checked", finding: "Finding", points: "Points",
  confirm: "I confirmed the new account with the landlord in person or on a phone number I already had",
  receipt: "Receipt", receiptNote: "Each entry is chained to the one before, so an edited copy no longer adds up. Keep the last code somewhere else to compare.",
  download: "Download receipt", none: "none",
  unchanged: "Nothing has changed since you verified this rental.",
  swapped: "The landlord's site now declares another account. Check for changes, or try to release the deposit.",
  prompt: "Explain this result in plain English: the verdict, the most serious findings and what I should do next.",
  verdicts: { Verified: "Verified", Caution: "Caution", "Do not send money": "Do not send money" },
  notEnough: ": not enough evidence",
  factors: {
    ownership: "Owner", account: "Receiving account", licence: "Licence", price: "Price",
    complaints: "Complaints and fraud record", photos: "Photo reuse", pressure: "Pressure signals", lease: "Lease terms",
  },
  statuses: { pass: "OK", warn: "Check", fail: "Problem", unknown: "No evidence" },
  changes: {
    "account.fingerprint": "Receiving account", "account.holderName": "Account holder", "identity.landlordName": "Landlord",
    "identity.key": "Landlord's signing key", "identity.licenceNumber": "Licence number", "identity.address": "Address",
    "identity.role": "Landlord's role", "terms.deposit": "Deposit", "terms.rentMonthly": "Monthly rent", "terms.termMonths": "Term in months",
    "terms.utilities": "Utilities", "terms.termination": "Ending the lease", "terms.currency": "Currency",
  },
  holds: {
    verified: ["Ready to hold", (money, name) => `You can hold a simulated deposit of ${money} for ${name}. The hold covers exactly these lease terms, this account and this landlord.`],
    authorized: ["Deposit on hold", (money, name) => `${money} is held for ${name} (simulated). If the terms, account or landlord change, the hold freezes.`],
    frozen: ["Frozen. The money never moved.", (money, name, changed) => `The ${money} hold is void. ${changed ? "This changed after you verified the rental:" : "The rental no longer checks out."}`],
    released: ["Deposit released", (money, name) => `${money} was released to ${name} (simulated).`],
    cancelled: ["Hold cancelled", () => "No money moved."],
  },
  buttons: {
    authorize: "Authorize hold", recheck: "Check for changes", release: "Release deposit", cancel: "Cancel hold",
    reverify: "Verify again", swap: "Demo: landlord changes the account",
  },
  reasons: {
    verified: "The owner, account, licence and record all check out. Still see the home before you pay.",
    unproven: "Nobody could confirm this landlord. That is not a sign of fraud, but there is no proof the rental is real either.",
  },
  steps: {
    stop: "Do not pay, and do not send documents. Keep the listing and the messages.",
    report: "Report the listing to the site it is on. If you already paid, call your bank now.",
    unproven: "Ask the landlord for proof of ownership and a viewing, in person or by live video, before you pay.",
    fix: "Ask the landlord about the points marked Problem or Check, and check again after they are fixed.",
    account: "Confirm the account in person, or on a phone number you already had. Do not use a number from the new message.",
    view: "See the home in person or by live video before you pay.",
    match: "Pay only the account in this report, and check again right before you pay.",
    frozen: "Do not pay the new account. Ask the landlord about the change in person, or on a phone number you already had.",
  },
};

const ZH = {
  lang: "zh-Hans",
  score: "满分 100", next: "接下来怎么做", ask: "请助手解释",
  evidence: "证据", checked: "检查项目", finding: "结果", points: "得分",
  confirm: "我已当面或拨打原本就有的电话号码，向房东确认了新账户",
  receipt: "核查记录", receiptNote: "每条记录都与上一条相连，改动过的副本会对不上。请把最后一个代码另存一处，以便比对。",
  download: "下载核查记录", none: "无",
  unchanged: "自您核实以来，没有任何变化。",
  swapped: "房东的网站现在给出了另一个账户。请检查变化，或试着放款。",
  prompt: "请用简体中文通俗地解释这次核查结果：结论是什么、最严重的问题有哪些、我接下来该怎么做。",
  verdicts: { Verified: "已核实", Caution: "需谨慎", "Do not send money": "不要付款" },
  notEnough: "：证据不足",
  factors: {
    ownership: "业主", account: "收款账户", licence: "出租许可", price: "价格",
    complaints: "投诉与欺诈记录", photos: "照片重复使用", pressure: "施压迹象", lease: "租约条款",
  },
  statuses: { pass: "正常", warn: "请留意", fail: "有问题", unknown: "无证据" },
  changes: {
    "account.fingerprint": "收款账户", "account.holderName": "账户持有人", "identity.landlordName": "房东",
    "identity.key": "房东的签名密钥", "identity.licenceNumber": "许可证号", "identity.address": "地址",
    "identity.role": "房东身份", "terms.deposit": "押金", "terms.rentMonthly": "月租", "terms.termMonths": "租期（月）",
    "terms.utilities": "水电费", "terms.termination": "退租条件", "terms.currency": "币种",
  },
  holds: {
    verified: ["可以冻结押金", (money, name) => `您可以为 ${name} 冻结一笔模拟押金 ${money}。它只对应当前的租约条款、收款账户和房东。`],
    authorized: ["押金已冻结保管", (money, name) => `已为 ${name} 保管 ${money}（模拟）。如果条款、账户或房东有变，这笔押金会被锁定。`],
    frozen: ["已锁定。钱从未转出。", (money, name, changed) => `这笔 ${money} 的押金保管已失效。${changed ? "您核实之后，以下内容发生了变化：" : "这处房源不再通过核查。"}`],
    released: ["押金已放款", (money, name) => `已向 ${name} 放款 ${money}（模拟）。`],
    cancelled: ["已取消保管", () => "没有任何款项转出。"],
  },
  buttons: {
    authorize: "授权保管押金", recheck: "检查变化", release: "放款", cancel: "取消保管",
    reverify: "重新核实", swap: "演示：房东更换账户",
  },
  reasons: {
    verified: "业主、收款账户、许可和记录均已核对无误。付款前仍请先看房。",
    unproven: "没有人能证实这位房东的身份。这不代表是诈骗，但也没有证据表明房源是真的。",
  },
  steps: {
    stop: "不要付款，也不要发送证件。请保留房源信息和聊天记录。",
    report: "向发布该房源的网站举报。如果已经付款，请立即联系您的银行。",
    unproven: "付款前，请让房东提供产权证明，并当面或通过实时视频看房。",
    fix: "就标为“有问题”或“请留意”的项目询问房东，解决后再核查一次。",
    account: `${HOW_TO_CONFIRM_ZH}不要使用新消息里给的号码。`,
    view: "付款前，请当面或通过实时视频看房。",
    match: "只向本报告中的账户付款，并在付款前再核查一次。",
    frozen: `不要向新账户付款。${HOW_TO_CONFIRM_ZH}`,
  },
};

/* ---- Findings in Chinese, by the arbiter's code ---- */

const NOT_OWNER = who => detail => `${who}“${/"(.*)"/.exec(detail)?.[1] ?? ""}”不是登记的业主或授权代理人。`;
const LOOKALIKE = who => detail => `${NOT_OWNER(who)(detail)}这个名字与登记姓名几乎相同，是常见的冒充手法。`;
const number = detail => /\d+/.exec(detail)?.[0] ?? "";
const NO_DECLARATION = "没有经过有效签名的房东声明。";

const SIGNALS = { "wire-only": "只收电汇等难以追回的付款", secrecy: "要求保密", "no-viewing": "不让看房", urgency: "催促付款" };
const LEASE_ITEMS = { term: "租期", deposit: "押金", utilities: "水电费", termination: "退租条件" };
const LICENCE_STATUSES = { expired: "已过期", revoked: "已吊销", suspended: "已暂停", unknown: "未知" };

export const ZH_FINDINGS = {
  "no-ownership-record": "登记处没有这个地址的业主信息，无法比对。",
  "listing-name-mismatch": NOT_OWNER("房源上的房东"),
  "listing-name-mismatch-near-miss": LOOKALIKE("房源上的房东"),
  "ownership-mismatch": NOT_OWNER("声明中的房东"),
  "ownership-mismatch-near-miss": LOOKALIKE("声明中的房东"),
  "pay-to-name-mismatch": NOT_OWNER("账户持有人"),
  "pay-to-name-mismatch-near-miss": LOOKALIKE("账户持有人"),
  "account-name-mismatch": NOT_OWNER("账户持有人"),
  "account-name-mismatch-near-miss": LOOKALIKE("账户持有人"),
  "no-valid-declaration": NO_DECLARATION,
  "declaration-other-address": "房东的声明针对的是另一个地址。",
  "name-only": "姓名与登记一致，但业主姓名是公开的，且没有登记签名密钥，无法证明身份。",
  "signing-key-mismatch": "声明用了业主的姓名，但签名密钥与该房产登记的不符。",
  "ownership-match": "声明中的房东姓名和签名密钥均与登记一致。",
  "no-declared-account": "房东没有声明收款账户。",
  "pay-to-other-account": "让您付款的账户，不是房东声明的账户。",
  "account-change-confirmed": "收款账户有变，您已向房东确认。",
  "account-changed": "收款账户在核实之后发生了变化。",
  "account-match": "账户持有人与登记的业主或代理人一致。",
  "no-licence-record": "登记处没有提供许可信息。",
  "licence-not-required": "这处房源不需要许可证。",
  "licence-missing": "需要许可证，但房东没有声明。",
  "licence-not-on-record": "声明的许可证号与该地址登记的不符。",
  "licence-not-valid": detail => {
    const status = /"(.*?)"/.exec(detail)?.[1] ?? "unknown";
    return `登记的许可证状态为“${LICENCE_STATUSES[status] ?? status}”，并非有效。`;
  },
  "licence-valid": "声明的许可证已登记且有效。",
  "no-price-comparison": "无法与该地区的租金中位数比较。",
  "price-normal": detail => describePrice(detail),
  "price-low": detail => describePrice(detail),
  "known-fraud": "登记处有关于这个地址或房东的欺诈记录。",
  "no-complaint-record": "登记处没有提供投诉记录。",
  "open-complaints": detail => `未结投诉：${number(detail)} 件。`,
  "no-open-complaints": "没有未结投诉。",
  "photos-not-checked": "没有检查房源照片是否被重复使用。",
  "photos-under-other-name": detail => `同样的照片出现在另外 ${number(detail)} 个以他人名义发布的房源中。`,
  "photos-copied-by-other": "有人用这些照片发布了同一处房源。这位房东已证明身份，另一条房源可能是诈骗。",
  "photos-at-other-address": "同一位房东把这些照片用在了另一个地址。",
  "photos-unique": "在演示照片库中，没有发现其他房源使用这些照片。",
  "text-not-checked": "房源文字缺失或不是英文，规则无法判断。",
  "no-pressure": "房源文字中没有发现施压迹象。",
  "pressure-signals": detail => `施压迹象：${[...detail.matchAll(/([a-z-]+) \("(.*?)"\)/g)].map(([, signal, quote]) => `${SIGNALS[signal] ?? signal}（“${quote}”）`).join("、")}。`,
  "lease-incomplete": detail => `租约条款缺少：${Object.keys(LEASE_ITEMS).filter(item => detail.includes(item)).map(item => LEASE_ITEMS[item]).join("、")}。`,
  "lease-complete": "租约条款包含租期、押金、水电费和退租条件。",
};

function describePrice(detail) {
  if (!number(detail)) return "租金与该地区中位数持平。";
  return `租金比该地区中位数${detail.includes("below") ? "低" : "高"} ${number(detail)}%。`;
}

/* ---- Messages the page gives in English ---- */

export const ZH_MESSAGES = {
  "sent its record": "已提供记录",
  "has no record of this address": "没有这个地址的记录",
  "sent a declaration": "已提供声明",
  "does not rent out this address": "不出租这个地址",
  "did not answer": "没有回应",
  "The registry or the landlord did not answer, so nothing was done. Try again.": "登记处或房东没有回应，因此没有执行任何操作。请重试。",
  "This did not come out as Verified, so the hold stays frozen.": "未能通过核实，押金保管仍处于锁定状态。",
  "The hold's receipts do not add up, so nothing was done.": "核查记录对不上，因此没有执行任何操作。",
  "You chose not to contact the other sites, so nothing was sent or checked.": "您选择不联系其他网站，因此没有发送或核查任何内容。",
  "Another check is still running. Wait for it to finish.": "另一项核查仍在进行，请稍候。",
  "The hold does not allow that now.": "目前无法对这笔押金执行该操作。",
};

/* ---- What the page asks for ---- */

export const WORDS = { en: EN, zh: ZH };

export const findingText = (lang, { code, detail }) => {
  if (lang === "en") return detail;
  const text = ZH_FINDINGS[code];
  return typeof text === "function" ? text(detail) : text ?? detail;
};

export const messageText = (lang, message) => (lang === "en" ? message : ZH_MESSAGES[message] ?? message);

/** The one sentence under the verdict. */
export function reasonText(lang, evaluation) {
  const { hardFails, blockers, factors, verdict } = evaluation;
  const { reasons } = WORDS[lang];
  if (hardFails.length) return findingText(lang, factors[hardFails[0]]);
  if (verdict === "Verified") return reasons.verified;
  const problem = blockers.find(name => factors[name].status !== "unknown");
  return problem ? findingText(lang, factors[problem]) : reasons.unproven;
}

/** What the tenant should do, most important first. */
export function nextSteps(lang, evaluation, hold) {
  const { steps } = WORDS[lang];
  const accountIsOff = ["pay-to-other-account", "account-changed"].includes(evaluation.factors.account.code);
  if (hold?.state === "frozen") return [steps.frozen];
  if (evaluation.verdict === "Verified") return [steps.view, steps.match];
  if (lacksEvidence(evaluation)) return [steps.unproven];
  if (evaluation.verdict === "Do not send money") return [steps.stop, steps.report];
  return [accountIsOff ? steps.account : steps.fix, steps.view];
}
