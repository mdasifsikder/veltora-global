import { notFound } from 'next/navigation';

const guides = {
  'product-research': {
    title: 'How to evaluate a product listing',
    description: 'A practical product research checklist covering specifications, compatibility, total cost, seller details and returns.',
    intro: 'A product page can look convincing and still leave important questions unanswered. Before choosing an item, check whether the listing gives you enough specific information to understand what is being offered and whether it fits your needs.',
    sections: [
      {
        heading: '1. Check the exact product and version',
        paragraphs: ['Read the full model name, size, colour, material, quantity and included accessories. Similar product names can refer to different generations or configurations.', 'For electronics and connected devices, confirm compatibility with your country, power standard, network, operating system and any accessories you already own. Do not assume that two items with similar photos have identical specifications.'],
        bullets: ['Confirm the model or SKU where available.', 'Check dimensions, materials and included components.', 'Look for regional restrictions, plugs, voltage and language support.', 'Read the listing for exclusions and items sold separately.'],
      },
      {
        heading: '2. Understand the complete cost',
        paragraphs: ['The displayed item price may not be the amount you ultimately pay. Before checkout, review shipping, taxes, import duties, currency conversion and any handling fees that apply to your destination.', 'Compare like with like: the same model, quantity, condition and delivery destination. A lower headline price may not represent the lower total cost.'],
        bullets: ['Check the seller’s current price and currency.', 'Review delivery charges and estimated delivery terms.', 'Check whether taxes or import duties are collected at checkout or later.', 'Review payment, refund and cancellation terms before confirming.'],
      },
      {
        heading: '3. Assess the seller’s information',
        paragraphs: ['Look for a clear seller identity, working customer-service channel and accessible policies. Check who handles fulfilment and who you contact if the item is damaged, incorrect or delayed.', 'Reviews can provide context, but they are not proof that a listing or seller is trustworthy. Consider the detail, recency and relevance of the information, and verify important claims directly with the seller.'],
        bullets: ['Find the seller’s contact and support details.', 'Read the return, refund and warranty policy.', 'Check whether the listing explains dispatch and fulfilment.', 'Treat unusually strong claims or pressure tactics cautiously.'],
      },
      {
        heading: '4. Make a decision using evidence',
        paragraphs: ['Write down the features that matter most to you, then compare each candidate against the same checklist. If a key specification, seller term or delivery condition is unclear, ask the seller before paying or choose a listing that provides clearer information.', 'The merchant’s live listing and checkout terms are authoritative. Product information can change after it appears on a discovery website.'],
        bullets: ['Prioritise verified specifications over promotional language.', 'Compare the full cost and seller policies.', 'Save the product page and order confirmation for your records.'],
      },
    ],
  },
  'compare-sellers': {
    title: 'How to compare online sellers',
    description: 'Learn how to compare online retailers using total cost, delivery terms, returns, support and payment transparency.',
    intro: 'Choosing where to buy is about more than finding the lowest displayed price. Two sellers offering the same item may have very different delivery options, return processes and customer support. Compare the full purchase experience before deciding.',
    sections: [
      {
        heading: '1. Compare the total delivered cost',
        paragraphs: ['Use the same destination country and delivery address when comparing sellers. Include the item price, shipping, taxes, duties and any disclosed service fees. Check the currency and how your payment provider may convert it.', 'If a seller cannot confirm that it serves your destination, treat delivery eligibility as unknown rather than assuming that an international listing ships worldwide.'],
        bullets: ['Compare the same product model and condition.', 'Check the final checkout total, not only the product-page price.', 'Confirm the destination is supported.', 'Review whether extra import charges may apply.'],
      },
      {
        heading: '2. Review delivery and fulfilment terms',
        paragraphs: ['Look for dispatch information, delivery estimates, tracking availability and any stated restrictions. An estimate is not a guarantee, and the seller’s current delivery terms should be checked before ordering.', 'Find out whether the seller or a separate fulfilment partner handles the parcel and who is responsible if it is lost or damaged.'],
        bullets: ['Check dispatch and delivery estimates.', 'Confirm whether tracking is provided.', 'Review remote-area or product-specific restrictions.', 'Understand who handles delivery problems.'],
      },
      {
        heading: '3. Compare returns and customer support',
        paragraphs: ['A useful return policy explains the return window, item condition requirements, process, costs and refund timing. Check whether return shipping is paid by the buyer and whether the seller has a local return address.', 'Look for a support channel that is appropriate for the order and keep the seller’s policy accessible in case you need it later.'],
        bullets: ['Read the return and refund policy before purchase.', 'Check warranty coverage and exclusions.', 'Find a working support contact.', 'Keep order numbers, receipts and seller correspondence.'],
      },
      {
        heading: '4. Check payment and account transparency',
        paragraphs: ['Complete payment only through the seller’s genuine checkout or another clearly identified authorised payment provider. Be cautious if a seller asks you to move the transaction to an unrelated messaging app or send money to a personal account.', 'Do not share passwords, one-time passcodes or full payment credentials with a person claiming to provide support.'],
        bullets: ['Check the exact website address before entering details.', 'Use a payment method with clear dispute procedures.', 'Never share one-time passcodes or passwords.', 'Save the final order confirmation.'],
      },
    ],
  },
  'shop-safely': {
    title: 'A safer online shopping checklist',
    description: 'Practical steps to check retailer websites, protect personal information and keep a record of online purchases.',
    intro: 'Online shopping is easier when you slow down long enough to verify the website, understand the offer and protect your account. No single sign—such as a padlock icon, a professional design or a positive review—guarantees that a seller is legitimate.',
    sections: [
      {
        heading: '1. Verify the website and offer',
        paragraphs: ['Check the spelling of the domain and make sure it matches the seller you intended to visit. Be careful with links in unexpected messages, lookalike domains, pop-ups and offers that create pressure to pay immediately.', 'HTTPS protects the connection between your browser and the site, but it does not prove that the business itself is trustworthy. Check the seller identity and policies separately.'],
        bullets: ['Type the known retailer address yourself when possible.', 'Check the domain spelling before signing in.', 'Be wary of extreme discounts and urgent payment demands.', 'Look for clear business and customer-service information.'],
      },
      {
        heading: '2. Protect your account and payment details',
        paragraphs: ['Use a unique password for each shopping account and enable multi-factor authentication where available. Never tell anyone your password or one-time passcode, even if they claim to be a courier, bank employee or seller representative.', 'Only enter payment details in the genuine checkout flow. Avoid public or shared devices for sensitive transactions, and sign out when you finish.'],
        bullets: ['Use unique passwords and a password manager.', 'Enable multi-factor authentication when offered.', 'Never share one-time passcodes or recovery codes.', 'Do not send card details through chat or email.'],
      },
      {
        heading: '3. Read the purchase terms',
        paragraphs: ['Before paying, review the final price, currency, delivery destination, return window, refund process and warranty conditions. Confirm whether the merchant or a third party is responsible for fulfilment and support.', 'If any important term is missing or contradictory, pause and ask the seller for clarification before completing the order.'],
        bullets: ['Confirm the final checkout total.', 'Check delivery eligibility and timing.', 'Understand returns, refunds and warranty exclusions.', 'Keep a copy of the listing and relevant terms.'],
      },
      {
        heading: '4. Keep records and act quickly if something is wrong',
        paragraphs: ['Save the order confirmation, receipt, tracking details and messages with the seller. If a charge looks unfamiliar or you believe your account has been compromised, contact your bank or payment provider using its official contact channel.', 'For a problem with the item or delivery, contact the merchant through the details on the official website or order confirmation. Follow the payment provider’s dispute process where appropriate.'],
        bullets: ['Keep order and payment records.', 'Monitor account and payment activity.', 'Use official support contacts—not numbers from suspicious messages.', 'Report unauthorised charges promptly to your payment provider.'],
      },
    ],
  },
  'windows-software-checklist': {
    title: 'How to choose Windows utility software',
    description: 'A practical checklist for choosing Windows utility software: compatibility, licence terms, privacy, updates, support and safe installation.',
    intro: 'A Windows utility can help with a specific task, but the product name alone does not tell you whether it is suitable for your computer. Before installing or purchasing software, confirm exactly what it does, which Windows versions it supports and what the licence includes. Use the publisher’s current documentation as the final source for technical and commercial details.',
    sections: [
      {
        heading: '1. Start with the task you need to solve',
        paragraphs: ['Describe the job before comparing tools. File organisation, PDF editing, screen recording, storage analysis and system maintenance are different tasks; a product designed for one should not be assumed to perform another.', 'Prefer software with a clearly explained feature set and documentation that matches your actual use case. Be cautious of broad promises such as making every computer faster or fixing every problem.'],
        bullets: ['Write down the exact task and the result you expect.', 'Check the listed features against that task.', 'Look for screenshots, documentation or a trial when offered.', 'Avoid paying for overlapping features you will not use.'],
      },
      {
        heading: '2. Confirm Windows and device compatibility',
        paragraphs: ['Check the publisher’s system requirements before downloading. Windows version, 32-bit or 64-bit support, processor architecture, available storage and required permissions can affect whether an application installs and works correctly.', 'Do not assume that a Windows edition is compatible with macOS, or that a Windows product supports every Windows release. Check the exact edition and version shown on the seller’s current page.'],
        bullets: ['Confirm supported Windows versions and system requirements.', 'Check whether the download is for Windows or a separate Mac edition.', 'Review processor, memory and storage requirements.', 'Check language, regional and administrator-permission requirements.'],
      },
      {
        heading: '3. Understand the licence and renewal terms',
        paragraphs: ['Software licences can differ significantly. A payment may cover one device, multiple devices, a fixed term or a recurring subscription. A free trial may have feature limits or convert to a paid plan, depending on the publisher’s terms.', 'Before paying, read the current licence, renewal, cancellation, refund and upgrade conditions. Do not rely on a price or licence description copied from an older comparison page.'],
        bullets: ['Check whether the licence is perpetual or time-limited.', 'Confirm the number of devices and users covered.', 'Look for automatic renewal and cancellation rules.', 'Review trial limits, upgrade costs and refund conditions.'],
      },
      {
        heading: '4. Review privacy and installation details',
        paragraphs: ['Read the publisher’s privacy information to understand what data the application collects and whether processing happens locally or through an online service. Check whether the software needs access to files, network connections or other permissions that are not essential to your intended task.', 'Download installers only from the publisher or a clearly authorised seller. During installation, read each screen and decline optional bundled software or settings you do not want.'],
        bullets: ['Read the privacy policy and data-handling explanation.', 'Check requested permissions against the software’s purpose.', 'Use the publisher’s official download or authorised seller link.', 'Review optional components before accepting installation.'],
      },
      {
        heading: '5. Check updates, support and recovery options',
        paragraphs: ['Useful software should explain how updates are delivered and where users can find release notes or support. For tools that modify files or system settings, understand how to undo changes and keep a separate backup of important data before using them.', 'Check whether help is available in a language and channel you can use. A clear support policy is more valuable than an unsupported promise of instant results.'],
        bullets: ['Look for update history and a stated support channel.', 'Check the publisher’s help pages and documentation.', 'Back up important files before system or storage changes.', 'Understand how to uninstall the application and restore settings.'],
      },
      {
        heading: '6. Make the final comparison',
        paragraphs: ['Compare products using the same checklist: task fit, compatibility, licence, privacy, update policy and total cost. If an important detail is missing, verify it with the publisher before purchasing.', 'Veltora is a product discovery and referral website. Product details and purchase terms can change; the seller’s current listing and checkout are authoritative.'],
        bullets: ['Choose the tool that best fits the task—not the longest feature list.', 'Compare the complete licence cost, including renewals.', 'Confirm the exact edition and download source.', 'Keep the receipt, licence details and support information.'],
      },
    ],
  },
};

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const guide = guides[slug];
  if (!guide) return { title: 'Guide not found | Veltora Global', robots: { index: false, follow: false } };
  return {
    title: guide.title,
    description: guide.description,
    alternates: { canonical: '/guides/' + slug },
    openGraph: { type: 'article', title: guide.title, description: guide.description, url: '/guides/' + slug },
  };
}

export default async function GuideDetailPage({ params }) {
  const { slug } = await params;
  const guide = guides[slug];
  if (!guide) notFound();

  return (
    <main className="min-h-screen bg-[#fafaf9] px-4 py-12 text-slate-900 sm:py-16">
      <article className="mx-auto max-w-3xl">
        <a href="/guides" className="text-sm font-bold text-blue-700">← All shopping guides</a>
        <header className="mt-8 border-b border-slate-200 pb-8">
          <p className="text-xs font-bold uppercase tracking-[.18em] text-blue-700">Veltora practical guide</p>
          <h1 className="mt-3 text-4xl font-black leading-tight tracking-tight sm:text-5xl">{guide.title}</h1>
          <p className="mt-5 text-lg leading-8 text-slate-600">{guide.intro}</p>
        </header>
        <div className="mt-8 space-y-10">
          {guide.sections.map((section) => (
            <section key={section.heading} className="space-y-4">
              <h2 className="text-2xl font-extrabold tracking-tight">{section.heading}</h2>
              {section.paragraphs.map((paragraph) => <p key={paragraph} className="text-base leading-8 text-slate-600">{paragraph}</p>)}
              <ul className="list-disc space-y-2 pl-6 text-sm leading-7 text-slate-700">
                {section.bullets.map((item) => <li key={item}>{item}</li>)}
              </ul>
            </section>
          ))}
        </div>
        <aside className="mt-12 rounded-2xl border border-blue-100 bg-blue-50/70 p-6">
          <h2 className="font-extrabold">Before you buy</h2>
          <p className="mt-2 text-sm leading-7 text-slate-700">
            Always confirm current product details, final price, availability and purchase terms directly with the seller.
            Veltora Global is a product discovery and referral website; the merchant handles the sale and fulfilment.
          </p>
        </aside>
        <nav aria-label="Guide navigation" className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-6 text-sm">
          <a href="/guides" className="font-bold text-blue-700">More guides</a>
          <a href="/" className="font-bold text-blue-700">Explore Veltora Global →</a>
        </nav>
      </article>
    </main>
  );
}
