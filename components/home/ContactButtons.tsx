export function ContactButtons({ phone, kakaoUrl, email, dark = false }: { phone: string; kakaoUrl: string; email: string; dark?: boolean }) {
  const plain = `rounded-full border px-6 py-3 text-sm font-bold ${dark ? "border-white/40 text-white" : "border-[#2d2925] text-[#2d2925]"}`;
  return (
    <div className="mt-8 flex flex-wrap gap-3">
      {kakaoUrl ? <a href={kakaoUrl} target="_blank" rel="noopener noreferrer" className="rounded-full bg-[#fee500] px-6 py-3 text-sm font-bold text-[#191600]">카카오톡 문의</a> : null}
      {phone ? <a href={`tel:${phone.replace(/[^0-9+]/g, "")}`} className={plain}>전화 {phone}</a> : null}
      {email ? <a href={`mailto:${email}`} className={plain}>이메일 {email}</a> : null}
    </div>
  );
}
