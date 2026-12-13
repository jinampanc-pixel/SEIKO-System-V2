import type { SeikoCommercialDocument } from "./seiko-billing";

type BillingBasis = "eligible" | "delivered";
export type InvoiceDraft = { document: SeikoCommercialDocument; basis: BillingBasis };
const key = (actor: string, orderId: string) =>
  "jinam:seiko:invoice-draft:v1:" + encodeURIComponent(actor) + ":" + encodeURIComponent(orderId);

export function listInvoiceDrafts(actor: string): InvoiceDraft[] {
  if (!actor) return [];
  try {
    const drafts = new Map<string,InvoiceDraft>();
    const prefixes = ["v1", "v2"].map(version=>`jinam:seiko:invoice-draft:${version}:${encodeURIComponent(actor)}:`);
    for (let index=0;index<window.localStorage.length;index++) {
      const storageKey=window.localStorage.key(index);if(!storageKey||!prefixes.some(prefix=>storageKey.startsWith(prefix)))continue;
      try {
        const draft=JSON.parse(window.localStorage.getItem(storageKey)||"null") as InvoiceDraft|null;
        if(typeof draft?.document?.id!=="string"||!draft.document.id||draft.document.kind!=="invoice"||draft.document.status!=="draft"||!Array.isArray(draft.document.lines))continue;
        const prior=drafts.get(draft.document.id);
        if(!prior||String(draft.document.updatedAt||"")>=String(prior.document.updatedAt||""))drafts.set(draft.document.id,draft);
      } catch { /* Keep valid drafts visible even if another entry is damaged. */ }
    }
    return [...drafts.values()].sort((a,b)=>String(b.document.updatedAt||"").localeCompare(String(a.document.updatedAt||"")));
  } catch { return []; }
}

export function readInvoiceDraft(actor: string, orderId: string): InvoiceDraft | null {
  return listInvoiceDrafts(actor).find(draft=>draft.document.orderId===orderId)||null;
}

export function storeInvoiceDraft(actor: string, document: SeikoCommercialDocument, basis: BillingBasis) {
  if (!actor) throw new Error("Sign in before saving an invoice draft.");
  const now=new Date().toISOString();
  const storageKey=`jinam:seiko:invoice-draft:v2:${encodeURIComponent(actor)}:${encodeURIComponent(document.id)}`;
  let createdAt=document.createdAt;
  try { createdAt ||= JSON.parse(window.localStorage.getItem(storageKey)||"null")?.document?.createdAt; } catch { /* Replace only this damaged draft with the open copy. */ }
  window.localStorage.setItem(storageKey, JSON.stringify({
    document: { ...document, status: "draft", number: "Draft", createdAt:createdAt||now, updatedAt:now }, basis,
  }));
  window.dispatchEvent(new Event("seiko:invoice-drafts-updated"));
}

export function clearIssuedInvoiceDraft(actor: string, orderId: string, invoiceId: string) {
  try {
    window.localStorage.removeItem(`jinam:seiko:invoice-draft:v2:${encodeURIComponent(actor)}:${encodeURIComponent(invoiceId)}`);
    if (JSON.parse(window.localStorage.getItem(key(actor,orderId))||"null")?.document?.id === invoiceId) {
      window.localStorage.removeItem(key(actor, orderId));
    }
    window.dispatchEvent(new Event("seiko:invoice-drafts-updated"));
  } catch {
    // Issuing succeeded even if this device could not clear its local draft.
  }
}

const settingFields = ['showSignatory','showSignature','showStamp','showSigningDate','showTerms','terms','signatory','supplier'] as const;
const settingsKey = (actor:string) => 'jinam:seiko:invoice-settings:v1:' + encodeURIComponent(actor);

export function rememberInvoiceSettings(actor:string,document:SeikoCommercialDocument) {
  if (!actor) return;
  const settings = Object.fromEntries(settingFields.map(field => [field,document[field]]));
  window.localStorage.setItem(settingsKey(actor),JSON.stringify(settings));
}

export function applyInvoiceSettings(actor:string,document:SeikoCommercialDocument):SeikoCommercialDocument {
  if (!actor || document.kind !== 'invoice') return document;
  try {
    const saved = JSON.parse(window.localStorage.getItem(settingsKey(actor)) || 'null');
    if (!saved || typeof saved !== 'object') return document;
    const settings = Object.fromEntries(settingFields.filter(field=>Object.hasOwn(saved,field)).map(field=>[field,saved[field]]));
    return {...document,...settings};
  } catch { return document; }
}
