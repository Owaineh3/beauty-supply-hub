import ContactForm from "@/components/ContactForm";

export const metadata = { title: "Contact" };

export default function ContactPage() {
  return (
    <div className="container-page max-w-xl py-14">
      <h1 className="section-heading">Contact us</h1>
      <p className="mt-4 text-charcoal-600">Questions, corrections, or partnership ideas — we read every message.</p>
      <div className="mt-8">
        <ContactForm />
      </div>
    </div>
  );
}
