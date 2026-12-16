import type { components } from '@fuzuki/api-client/public';

type Input = components['schemas']['SelectionInquiryInput'];

export function inquiryBody({requestId, contact, note, consent, items}: Input) {
  return {
    requestId, consent, contact: contact.trim(), note: note.trim(),
    kind: items ? 'purchase' : 'selection',
    items: (items ?? []).map(({name, quantity})=>({name:name.trim(), quantity}))
  };
}
