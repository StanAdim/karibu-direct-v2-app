export type LegalDocumentKind = 'terms' | 'privacy'

export type LegalBlock =
  | { type: 'p'; text: string }
  | { type: 'ul'; items: string[] }
  | { type: 'note'; text: string }

export interface LegalSection {
  id: string
  title: string
  blocks: LegalBlock[]
}

export interface LegalDocument {
  kind: LegalDocumentKind
  title: string
  eyebrow: string
  icon: string
  summary: string
  lastUpdatedLabel: string
  pagePath: string
  sections: LegalSection[]
}

const LAST_UPDATED = '3 December 2026'

const TERMS: LegalDocument = {
  kind: 'terms',
  title: 'Terms of Service',
  eyebrow: 'Legal',
  icon: 'i-lucide-scale',
  summary:
    'These Terms of Service govern how you access and use KaribCon, including browsing events, creating an account, buying or holding tickets, and using organizer tools.',
  lastUpdatedLabel: LAST_UPDATED,
  pagePath: '/terms',
  sections: [
    {
      id: 'agreement',
      title: '1. Agreement to these terms',
      blocks: [
        {
          type: 'p',
          text: 'KaribCon is an event discovery and management platform operated for attendees, organizers, and administrators. By creating an account, accessing the service, or using any related tools, you agree to these Terms of Service and to our Privacy Policy.',
        },
        {
          type: 'p',
          text: 'If you use KaribCon on behalf of an organization, you confirm that you have authority to bind that organization, and “you” includes both you and that organization.',
        },
        {
          type: 'note',
          text: 'If you do not agree, do not create an account or continue using the platform.',
        },
      ],
    },
    {
      id: 'eligibility',
      title: '2. Eligibility and accounts',
      blocks: [
        {
          type: 'p',
          text: 'You must provide accurate registration details and keep them current. You are responsible for activity that occurs under your account, including access by people you invite as co-organizers or administrators.',
        },
        {
          type: 'ul',
          items: [
            'You must be legally able to enter a contract in your jurisdiction.',
            'You must not impersonate another person or misrepresent your affiliation with an organization.',
            'You must keep your password confidential and notify us promptly of unauthorized access.',
            'We may refuse, suspend, or reclaim usernames or accounts that violate these terms or applicable law.',
          ],
        },
      ],
    },
    {
      id: 'roles',
      title: '3. Roles on the platform',
      blocks: [
        {
          type: 'p',
          text: 'KaribCon supports distinct roles. Features available to you depend on the role assigned to your account and on any organizer application that has been reviewed and approved.',
        },
        {
          type: 'ul',
          items: [
            'Attendees may browse public events, save listings, manage tickets, and register for sessions where enabled.',
            'Organizers may create and manage events, tickets, sessions, speakers, checkpoints, and related communications after approval.',
            'Administrators review organizer applications, moderate listings, and operate platform settings.',
          ],
        },
      ],
    },
    {
      id: 'content',
      title: '4. Events, listings, and your content',
      blocks: [
        {
          type: 'p',
          text: 'Organizers are solely responsible for the accuracy of event details, including dates, venues, capacity, accessibility information, ticket prices, and refund rules. KaribCon hosts listings and tools; it does not become the organizer of your event unless we expressly say otherwise in writing.',
        },
        {
          type: 'p',
          text: 'You retain ownership of content you submit (such as descriptions, images, speaker biographies, and organization profiles). You grant KaribCon a non-exclusive licence to host, display, and distribute that content as needed to operate, promote, and improve the service.',
        },
        {
          type: 'ul',
          items: [
            'Do not post content you do not have the right to use.',
            'Do not upload unlawful, deceptive, defamatory, or infringing material.',
            'We may remove, unfeature, or decline to publish listings that violate these terms, local law, or our operational standards.',
          ],
        },
      ],
    },
    {
      id: 'tickets',
      title: '5. Tickets, payments, and refunds',
      blocks: [
        {
          type: 'p',
          text: 'When ticketing is enabled, purchases are a contract between the attendee and the organizer, except where a payment provider’s terms also apply. Platform fees, taxes, and payout timing—if shown at checkout or in organizer settings—form part of the transaction.',
        },
        {
          type: 'ul',
          items: [
            'Ticket availability, session capacity, and check-in rules are set by the organizer and enforced through the tools they configure.',
            'Refunds, transfers, and complimentary tickets follow the organizer’s published policy and any mandatory consumer-protection rules.',
            'Chargebacks, fraud, or unpaid amounts may result in cancelled tickets and restricted accounts.',
            'KaribCon is not a bank or insurer and does not guarantee event quality, attendance, or that an event will take place as described.',
          ],
        },
      ],
    },
    {
      id: 'organizers',
      title: '6. Organizer obligations',
      blocks: [
        {
          type: 'p',
          text: 'If you host events on KaribCon, you agree to run them lawfully and to treat attendee data with care.',
        },
        {
          type: 'ul',
          items: [
            'Obtain licences, insurance, and venue permissions required for your event.',
            'Honour tickets sold through the platform and communicate cancellations or material changes promptly.',
            'Use attendee lists only for the event and related service messages, unless you have a separate lawful basis for marketing.',
            'Configure checkpoints, sessions, and access control honestly; do not circumvent capacity or safety limits.',
            'Pay any platform or processing fees that apply to your account.',
          ],
        },
      ],
    },
    {
      id: 'conduct',
      title: '7. Acceptable use',
      blocks: [
        {
          type: 'p',
          text: 'You agree not to misuse KaribCon or interfere with other users’ experience.',
        },
        {
          type: 'ul',
          items: [
            'No scraping, reverse engineering, or automated access except as allowed by a documented public API and its rate limits.',
            'No attempts to probe, disrupt, or overload the service, or to access another user’s account or data.',
            'No resale of tickets in violation of organizer rules or applicable law.',
            'No harassment, hate, or threats directed at staff, organizers, or attendees.',
            'No use of the platform to promote illegal events or to launder funds.',
          ],
        },
      ],
    },
    {
      id: 'ip',
      title: '8. KaribCon intellectual property',
      blocks: [
        {
          type: 'p',
          text: 'The KaribCon name, logo, layout, software, and documentation are owned by us or our licensors. You may not copy, modify, or create derivative works from the platform except as these terms allow.',
        },
      ],
    },
    {
      id: 'availability',
      title: '9. Availability and changes to the service',
      blocks: [
        {
          type: 'p',
          text: 'We aim to keep KaribCon available and reliable, including during peak registration windows, but we do not warrant uninterrupted or error-free operation. Features may be added, limited, or withdrawn as the product evolves.',
        },
        {
          type: 'p',
          text: 'We may introduce maintenance windows, capacity limits, or additional verification (for example for organizers or payouts) where needed for security or compliance.',
        },
      ],
    },
    {
      id: 'disclaimer',
      title: '10. Disclaimers',
      blocks: [
        {
          type: 'p',
          text: 'The service is provided on an “as is” and “as available” basis. To the fullest extent permitted by law, we disclaim implied warranties of merchantability, fitness for a particular purpose, and non-infringement.',
        },
        {
          type: 'p',
          text: 'We do not control third-party venues, payment processors, maps, messaging providers, or organizer conduct. Your dealings with them are at your own risk, subject to their terms.',
        },
      ],
    },
    {
      id: 'liability',
      title: '11. Limitation of liability',
      blocks: [
        {
          type: 'p',
          text: 'To the fullest extent permitted by law, KaribCon and its operators, officers, and suppliers will not be liable for lost profits, lost tickets, lost data, reputational harm, or indirect, incidental, special, or consequential damages arising from your use of the service or from any event listed on it.',
        },
        {
          type: 'p',
          text: 'Our aggregate liability for claims relating to the service is limited to the greater of (a) the fees you paid to KaribCon for the service in the three months before the claim, or (b) twenty United States dollars (or local equivalent), except where liability cannot be limited, such as for fraud or personal injury caused by our negligence.',
        },
      ],
    },
    {
      id: 'termination',
      title: '12. Suspension and termination',
      blocks: [
        {
          type: 'p',
          text: 'You may stop using KaribCon at any time. We may suspend or close accounts that violate these terms, pose a security risk, or remain inactive. Organizers remain responsible for honouring valid tickets issued before suspension, except where fraud or legal process requires otherwise.',
        },
      ],
    },
    {
      id: 'changes',
      title: '13. Changes to these terms',
      blocks: [
        {
          type: 'p',
          text: 'We may update these terms as the product, fees, or legal requirements change. We will post the revised date on this page and, for material changes, provide additional notice through the service or email where reasonably practicable. Continued use after the effective date constitutes acceptance.',
        },
      ],
    },
    {
      id: 'law',
      title: '14. Governing law',
      blocks: [
        {
          type: 'p',
          text: 'These terms are governed by the laws of the United Republic of Tanzania, without regard to conflict-of-law rules. Courts located in Tanzania have exclusive jurisdiction, except that we may seek injunctive relief in any venue to protect intellectual property or platform security.',
        },
        {
          type: 'note',
          text: 'Mandatory consumer protections in your country of residence still apply where they cannot be waived.',
        },
      ],
    },
    {
      id: 'contact',
      title: '15. Contact',
      blocks: [
        {
          type: 'p',
          text: 'Questions about these terms may be sent to support@karibcon.com. Please include the email on your account and a brief description of the issue so we can route it correctly.',
        },
      ],
    },
  ],
}

const PRIVACY: LegalDocument = {
  kind: 'privacy',
  title: 'Privacy Policy',
  eyebrow: 'Legal',
  icon: 'shield',
  summary:
    'This Privacy Policy explains what information KaribCon collects, how we use it to operate the platform, who we share it with, and the choices available to you.',
  lastUpdatedLabel: LAST_UPDATED,
  pagePath: '/privacy',
  sections: [
    {
      id: 'who',
      title: '1. Who we are',
      blocks: [
        {
          type: 'p',
          text: 'KaribCon is the controller of personal data processed to run the website, accounts, ticketing, and organizer tools. Organizers may also act as independent controllers when they collect attendee details for their own events, communications, or on-site operations.',
        },
        {
          type: 'p',
          text: 'If you have privacy questions, contact support@karibcon.com. We operate primarily in Tanzania and serve users in East Africa and beyond.',
        },
      ],
    },
    {
      id: 'collect',
      title: '2. Information we collect',
      blocks: [
        {
          type: 'p',
          text: 'We collect information you provide, information created by your use of the service, and limited information from partners such as payment processors.',
        },
        {
          type: 'ul',
          items: [
            'Account data: name, email, phone number, password (stored in hashed form), role, and organization profile fields.',
            'Event and ticketing data: listings you create, tickets you hold, session registrations, check-in records, and related timestamps.',
            'Support and applications: messages you send us, organizer applications, and documents you upload for review.',
            'Technical data: device type, browser, IP address, approximate location derived from IP, and diagnostic logs needed to keep the service secure.',
            'Payment metadata: transaction identifiers, amounts, and payout status. We do not store full card numbers on KaribCon servers when a processor handles checkout.',
          ],
        },
      ],
    },
    {
      id: 'use',
      title: '3. How we use information',
      blocks: [
        {
          type: 'p',
          text: 'We use personal data only as needed to provide and improve KaribCon.',
        },
        {
          type: 'ul',
          items: [
            'Create and authenticate accounts, and recover access when you request it.',
            'Show events, process registrations, issue tickets, and support check-in and session capacity.',
            'Review organizer applications, moderate listings, and prevent fraud or abuse.',
            'Send transactional email (receipts, schedule changes, security alerts). Marketing email is sent only where you have opted in or another lawful basis applies.',
            'Measure product performance, fix defects, and plan capacity.',
            'Comply with law, enforce these terms, and respond to lawful requests.',
          ],
        },
      ],
    },
    {
      id: 'bases',
      title: '4. Legal bases',
      blocks: [
        {
          type: 'p',
          text: 'Where data-protection law requires a legal basis, we rely on one or more of the following: performance of a contract (providing the account and ticketing features you request); legitimate interests (securing the platform, moderating abuse, understanding how features are used); consent (optional analytics, marketing, or non-essential cookies); and legal obligation (tax, accounting, or regulatory requests).',
        },
      ],
    },
    {
      id: 'sharing',
      title: '5. How we share information',
      blocks: [
        {
          type: 'p',
          text: 'We do not sell your personal information. We share it only in the situations below.',
        },
        {
          type: 'ul',
          items: [
            'With organizers of events you register for, so they can fulfil the ticket, manage sessions, and run check-in.',
            'With service providers who host infrastructure, send email, process payments, or provide analytics, under contracts that limit their use of the data.',
            'With professional advisers or authorities when required by law or to protect users, the public, or the platform.',
            'In connection with a merger, financing, or transfer of operations, subject to appropriate confidentiality and notice where required.',
          ],
        },
        {
          type: 'note',
          text: 'Organizers are responsible for their own attendee communications and for complying with local privacy rules when they export or market to lists.',
        },
      ],
    },
    {
      id: 'retention',
      title: '6. Retention',
      blocks: [
        {
          type: 'p',
          text: 'We keep account and transaction records for as long as your account is active and for a reasonable period afterward to handle refunds, disputes, security investigations, and legal retention duties. Check-in and session logs are kept for operational and audit purposes. When data is no longer needed, we delete or irreversibly anonymize it.',
        },
      ],
    },
    {
      id: 'security',
      title: '7. Security',
      blocks: [
        {
          type: 'p',
          text: 'We use administrative, technical, and organizational measures appropriate to the sensitivity of the data, including encrypted transport, hashed passwords, role-based access, and activity logging. No method of transmission or storage is completely secure; you should also protect your own devices and credentials.',
        },
      ],
    },
    {
      id: 'rights',
      title: '8. Your choices and rights',
      blocks: [
        {
          type: 'p',
          text: 'Subject to applicable law, you may request access, correction, deletion, or a copy of personal data we hold about you, and you may object to or restrict certain processing. You can update much of your profile from account settings. To exercise other rights, email support@karibcon.com from the address on your account.',
        },
        {
          type: 'p',
          text: 'You may unsubscribe from optional marketing at any time. Transactional messages about tickets, security, or material event changes may still be sent because they are part of the service.',
        },
      ],
    },
    {
      id: 'transfers',
      title: '9. International processing',
      blocks: [
        {
          type: 'p',
          text: 'Your information may be processed in Tanzania and in other countries where our infrastructure or vendors operate. Where required, we use contractual and technical safeguards for those transfers.',
        },
      ],
    },
    {
      id: 'children',
      title: '10. Children',
      blocks: [
        {
          type: 'p',
          text: 'KaribCon is not directed at children under 16. If you believe we have collected personal data from a child without appropriate consent, contact us and we will take steps to delete it.',
        },
      ],
    },
    {
      id: 'cookies',
      title: '11. Cookies',
      blocks: [
        {
          type: 'p',
          text: 'We use essential cookies and similar storage to keep you signed in, protect the session, and remember basic preferences. Analytics or personalization cookies, if introduced, will be described on the Cookie settings page and enabled only with consent where the law requires it.',
        },
      ],
    },
    {
      id: 'changes',
      title: '12. Changes to this policy',
      blocks: [
        {
          type: 'p',
          text: 'We will post updates here and revise the “last updated” date. Material changes will be highlighted in the product or by email when reasonably practicable.',
        },
      ],
    },
    {
      id: 'contact',
      title: '13. Contact',
      blocks: [
        {
          type: 'p',
          text: 'Privacy requests: support@karibcon.com. We will respond within a reasonable period and may need to verify that the request comes from the account holder.',
        },
      ],
    },
  ],
}

const DOCUMENTS: Record<LegalDocumentKind, LegalDocument> = {
  terms: TERMS,
  privacy: PRIVACY,
}

export function getLegalDocument(kind: LegalDocumentKind): LegalDocument {
  return DOCUMENTS[kind]
}
