import QRCode from "qrcode";
import { displayPhone, whatsAppLink } from "@/lib/phone";
import { DialogButton } from "./forms";
import { Icon } from "./icons";

/** On a phone this dials, and AfterCall asks how it went when they come back. On a computer it shows the number and a code to scan with a phone. */
export async function CallButton({ phone, lead, followUp, className = "btn" }: { phone: string; lead: string; followUp?: string; className?: string }) {
  const qr = await QRCode.toDataURL(`tel:${phone}`, { margin: 1, width: 220 });
  return (
    <>
      <a href={`tel:${phone}`} data-call={lead} data-follow-up={followUp} className={`${className} pointer-fine:hidden`}><Icon name="phone" size={17} />Call</a>
      <DialogButton label={<><Icon name="phone" size={17} />Call</>} title="Call this number" className={`${className} pointer-coarse:hidden`}>
        <p className="text-center text-2xl font-semibold tracking-tight select-all">{displayPhone(phone)}</p>
        <img src={qr} alt={`QR code to call ${displayPhone(phone)}`} width={220} height={220} className="mx-auto mt-3" />
        <p className="mt-3 text-center text-muted">Scan with your phone&apos;s camera to dial.</p>
        <p className="mt-4 text-center"><a href={`tel:${phone}`} className="link">Call from this computer</a></p>
      </DialogButton>
    </>
  );
}

export function WhatsAppButton({ phone, className = "btn" }: { phone: string; className?: string }) {
  return <a href={whatsAppLink(phone)} target="_blank" rel="noopener noreferrer" className={className}><Icon name="whatsapp" size={17} />WhatsApp</a>;
}
