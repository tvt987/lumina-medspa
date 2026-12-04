import { PATIENT_REVIEWS, SWISS_TECH_SPECS } from '../data/clinicalData';
import type { Locale } from '../types/clinical';
import { ShieldCheckIcon, StarIcon } from './Icons';

interface TechnologyAndReviewsProps {
  locale: Locale;
}

export function TechnologyAndReviews({ locale }: TechnologyAndReviewsProps) {
  return (
    <section
      id="technology"
      className="scroll-mt-20 py-16 lg:py-24 border-b swiss-hairline"
      style={{ backgroundColor: 'var(--bg-subtle)' }}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-20">
        {/* Swiss Clinical Technology Showcase */}
        <div>
          <div className="max-w-2xl mb-10">
            <div
              className="font-mono-tech text-[11px] uppercase tracking-[0.2em] mb-3"
              style={{ color: 'var(--accent-strong)' }}
            >
              {locale === 'vi'
                ? 'PROTOCOL 05 / HẠ TẦNG CÔNG NGHỆ THỤY SĨ'
                : 'PROTOCOL 05 / SWISS CLINICAL INFRASTRUCTURE'}
            </div>
            <h2 className="font-serif-display text-3xl sm:text-4xl lg:text-5xl font-medium leading-[1.08]">
              {locale === 'vi'
                ? 'Độ Chính Xác Quang Học & Không Gian Vô Trùng ISO-13485'
                : 'Optical Precision & ISO-13485 Sterile Suites'}
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-stretch">
            {/* Primary Tech Photo Frame */}
            <div className="lg:col-span-6 flex flex-col gap-5">
              <div
                className="rounded-3xl p-2.5 border overflow-hidden"
                style={{
                  backgroundColor: 'var(--surface)',
                  borderColor: 'var(--border-strong)',
                  boxShadow: 'var(--shadow-card)',
                }}
              >
                <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-stone-900">
                  <img
                    src="./media/dental-tech.webp"
                    alt={
                      locale === 'vi'
                        ? 'Thiết bị quét 3D iTero Element và phôi sứ Veneer E.max chuẩn Thụy Sĩ'
                        : 'Swiss 3D intraoral optical scanner and E.max porcelain veneers on honed marble'
                    }
                    width={960}
                    height={720}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                  <div
                    className="absolute bottom-3.5 left-3.5 right-3.5 rounded-xl px-4 py-3 backdrop-blur-md border text-[#FAF8F4] flex items-center justify-between gap-3"
                    style={{
                      backgroundColor: 'rgba(17, 16, 15, 0.64)',
                      borderColor: 'rgba(250, 248, 244, 0.2)',
                    }}
                  >
                    <div>
                      <div className="font-mono-tech text-[10px] uppercase tracking-[0.16em] opacity-80">
                        OPTICAL CAD/CAM LAB
                      </div>
                      <div className="text-xs sm:text-sm font-medium mt-0.5">
                        {locale === 'vi'
                          ? 'iTero Element 5D Plus & Sứ E.max Ivoclar Thụy Sĩ'
                          : 'iTero Element 5D Plus & Ivoclar Swiss E.max Ceramics'}
                      </div>
                    </div>
                    <span className="font-mono-tech text-xs font-semibold shrink-0">
                      0.2mm
                    </span>
                  </div>
                </div>
              </div>

              {/* Secondary Aesthetic Skin Suite Strip */}
              <div
                className="swiss-card rounded-2xl p-3 flex flex-col sm:flex-row items-center gap-4"
              >
                <div className="w-full sm:w-40 aspect-[4/3] shrink-0 overflow-hidden rounded-xl bg-stone-900">
                  <img
                    src="./media/skin-suite.webp"
                    alt={
                      locale === 'vi'
                        ? 'Phòng trị liệu da liễu riêng tư cách âm tại Lumina MedSpa'
                        : 'Private acoustic-insulated dermatology suite at Lumina MedSpa'
                    }
                    width={960}
                    height={720}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="px-1 pb-1 sm:py-1">
                  <div
                    className="font-mono-tech text-[10px] uppercase tracking-[0.16em]"
                    style={{ color: 'var(--accent-strong)' }}
                  >
                    PRIVATE SUITE ARCHITECTURE
                  </div>
                  <h3 className="font-serif-display text-2xl font-medium mt-1">
                    {locale === 'vi'
                      ? 'Phòng Trị Liệu Đơn Cách Âm 100%'
                      : '100% Acoustic-Insulated Single Suites'}
                  </h3>
                  <p
                    className="text-xs leading-relaxed mt-1.5"
                    style={{ color: 'var(--ink-secondary)' }}
                  >
                    {locale === 'vi'
                      ? 'Hệ thống lọc khí áp suất dương HEPA H14 tiêu chuẩn bệnh viện Thụy Sĩ, đảm bảo sự riêng tư tuyệt đối cho khách hàng VIP.'
                      : 'Swiss hospital-grade HEPA H14 positive-pressure air filtration with complete acoustic discretion for executive guests.'}
                  </p>
                </div>
              </div>
            </div>

            {/* 4 Precision Spec Cards */}
            <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {SWISS_TECH_SPECS.map((spec) => (
                <div
                  key={spec.code}
                  className="swiss-card rounded-2xl p-5 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <span
                        className="font-mono-tech text-[10.5px] uppercase tracking-[0.16em]"
                        style={{ color: 'var(--ink-muted)' }}
                      >
                        {spec.code}
                      </span>
                      <ShieldCheckIcon
                        className="h-4.5 w-4.5"
                        style={{ color: 'var(--sage)' }}
                      />
                    </div>
                    <div
                      className="font-mono-tech text-3xl font-semibold tracking-tight"
                      style={{ color: 'var(--accent-strong)' }}
                    >
                      {spec.metric}
                    </div>
                    <div
                      className="font-mono-tech text-[10.5px] uppercase tracking-wider mt-1"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      {spec.metricLabel[locale]}
                    </div>
                    <h3 className="font-serif-display text-2xl font-medium mt-4 leading-snug">
                      {spec.name}
                    </h3>
                    <p
                      className="text-xs leading-relaxed mt-2"
                      style={{ color: 'var(--ink-secondary)' }}
                    >
                      {spec.desc[locale]}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Verified Patient Reviews */}
        <div>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <div
                className="font-mono-tech text-[11px] uppercase tracking-[0.2em] mb-2"
                style={{ color: 'var(--accent-strong)' }}
              >
                {locale === 'vi'
                  ? 'KHÁCH HÀNG ĐÃ XÁC THỰC HỒ SƠ ĐIỀU TRỊ'
                  : 'VERIFIED PATIENT DOSSIERS'}
              </div>
              <h2 className="font-serif-display text-3xl sm:text-4xl font-medium">
                {locale === 'vi'
                  ? 'Cảm Nhận Thực Tế Sau Điều Trị'
                  : 'Verified Clinical Experiences'}
              </h2>
            </div>

            <div className="inline-flex items-center gap-2 rounded-full border px-4 py-2"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border-strong)',
              }}
            >
              <div className="flex items-center gap-0.5" style={{ color: 'var(--accent-strong)' }}>
                {[0, 1, 2, 3, 4].map((i) => (
                  <StarIcon key={i} className="h-3.5 w-3.5" />
                ))}
              </div>
              <span className="font-mono-tech text-xs font-semibold">4.98 / 5.0</span>
              <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                (12,400+ {locale === 'vi' ? 'ca' : 'cases'})
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {PATIENT_REVIEWS.map((review) => (
              <article
                key={review.id}
                className="swiss-card rounded-2xl p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <span
                      className="font-mono-tech text-[10px] uppercase tracking-[0.14em] px-2.5 py-1 rounded-full"
                      style={{
                        backgroundColor: 'var(--sage-soft)',
                        color: 'var(--sage)',
                      }}
                    >
                      {review.caseCode}
                    </span>
                    <span className="font-mono-tech text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                      {review.verifiedDate}
                    </span>
                  </div>

                  <p className="font-serif-display text-xl italic leading-relaxed">
                    &ldquo;{review.quote[locale]}&rdquo;
                  </p>
                </div>

                <div
                  className="mt-6 pt-4 border-t"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold">{review.patientName}</div>
                      <div className="text-xs mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                        {review.patientMeta[locale]}
                      </div>
                    </div>
                    <div
                      className="inline-flex items-center gap-1 font-mono-tech text-xs font-semibold"
                      style={{ color: 'var(--accent-strong)' }}
                    >
                      <StarIcon className="h-3.5 w-3.5" />
                      <span>{review.rating}</span>
                    </div>
                  </div>
                  <div
                    className="mt-2.5 font-mono-tech text-[10.5px]"
                    style={{ color: 'var(--accent-strong)' }}
                  >
                    {review.treatmentName[locale]}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
