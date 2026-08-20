export const metadata = { title: "About" };

export default function AboutPage() {
  return (
    <div className="container-page max-w-3xl py-14">
      <h1 className="section-heading">About BeautySupply Hub</h1>
      <p className="mt-5 text-charcoal-700">
        BeautySupply Hub is a sourcing directory built for new beauty brand founders — Instagram and TikTok
        entrepreneurs, estheticians, salon owners, makeup artists, and small retailers — who need to find beauty
        manufacturers that actually accept small orders.
      </p>
      <p className="mt-4 text-charcoal-700">
        We started with private-label and white-label skincare and haircare manufacturers because that's where most
        new brands begin. Cosmetics, fragrances, nail products, salon equipment, and custom formulation partners are
        on the roadmap as the directory grows.
      </p>
      <p className="mt-4 text-charcoal-700">
        Every listing is labeled honestly. We never present unverified information as verified, and we don't run
        fake testimonials, fake counts, or fake logos. If data is demo data, it's labeled as demo data.
      </p>
    </div>
  );
}
