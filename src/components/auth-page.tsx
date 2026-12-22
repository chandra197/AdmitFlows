import { AdmitFlowsBrand } from "./brand";

export function AuthPage({ children, footer }: { children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col items-center px-5">
      <div className="pt-8 md:pt-12"><AdmitFlowsBrand /></div>
      <main className="mt-10 w-full max-w-[460px] md:mt-20">{children}</main>
      <footer className="mt-auto py-7 text-center text-[13.5px] text-[#66666e]">{footer}</footer>
    </div>
  );
}
