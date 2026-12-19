(() => {
  'use strict';

  /* ========================================================================
     1. Full EN / PL Dictionary (Default: EN)
     ======================================================================== */
  const I18N = {
    en: {
      'nav.features': 'Features',
      'nav.architecture': 'Architecture',
      'nav.compare': 'Compare',
      'nav.dx': 'MCP & DX',
      'nav.demo': 'Demo',
      'common.copy': 'Copy',
      'common.copied': 'Copied ✓',
      'common.inspect': 'Inspect ↗',
      'hero.badgeMid': 'Native Zero-ETL Module',
      'hero.badgeRight': 'v0.10.0 Live',
      'hero.title': 'Zero-ETL Native <span class="accent-word">Marketing Automation</span> for Open Mercato',
      'hero.sub': 'Stop paying the Klaviyo & HubSpot contact tax. Run B2B Quote-to-Cash, Multi-Armed Bandit optimization, Live ERP Connected Content, Domain Warmup, Smart Sunset, GDPR/PKE audit packs, Paid Ad Audience Sync, and 82 agent-native MCP tools directly inside your self-hosted Open Mercato app — with 74/74 privacy, data-exit, and AES-GCM encryption.',
      'hero.watchDemo': 'Watch Demo',
      'hero.viewGithub': 'View on GitHub',
      'hero.pause': 'Pause',
      'hero.play': 'Play',
      'metrics.entities': 'Database entities',
      'metrics.steps': 'Journey steps',
      'metrics.mcp': 'Agent-native MCP & AI tools',
      'metrics.blocks': 'Email Studio blocks',
      'metrics.templates': 'Journey templates',
      'bento.eyebrow': 'Real Product Screens · v0.10.0',
      'bento.title': 'Everything your growth team needs, wired directly to ERP & CRM',
      'bento.desc': 'Every screenshot below is captured straight from Open Mercato v0.12+. Click any screen to inspect it at full resolution.',
      'bento.tabAll': 'All',
      'bento.tabStudio': 'Studio & Journeys',
      'bento.tabRevenue': 'Revenue & WMS',
      'bento.tabAi': 'CRM, AI & Next',
      'bento.hint': 'Click any screen for full-res lightbox · ← / → to browse',
      'bento.c1Title': 'Overdue Invoice Guard',
      'bento.c1Desc': 'Pause promotional sends while a customer has an unpaid overdue invoice, and keep transactional, dunning, and DOI mail flowing.',
      'bento.c2Title': 'Multi-Armed Bandit',
      'bento.c2Desc': 'Reallocate split traffic toward the leading variant, keep a 10% exploration floor, and lock a winner with an auditable weight history.',
      'bento.c3Title': 'Live ERP Connected Content',
      'bento.c3Desc': 'Drop quote, invoice, shipment, renewal, and live SKU blocks into Email Studio and preview Sample, Fallback, or Live contact data.',
      'bento.c4Title': 'Domain Warmup',
      'bento.c4Desc': 'Ramp daily volume per sending channel with bounce and spam brakes, then pause or resume from the warmup plan list.',
      'bento.c5Title': 'Smart Sunset',
      'bento.c5Desc': 'Detect inactive contacts, ignore Apple MPP opens under 2 seconds, and preview dry-run impact before suppressing anyone.',
      'bento.c6Title': '1-Click Audit Packs',
      'bento.c6Desc': 'Generate signed GDPR/PKE proof packs for one contact or the whole organization, and keep only legal-retention hashes after erasure.',
      'bento.c7Title': 'Paid Ad Audience Sync',
      'bento.c7Desc': 'Sync consent-gated hashed audiences to Meta, Google, LinkedIn, or a signed webhook, with Activate and Run now under human control.',
      'bento.c7Guard': 'AI cannot publish · Human approval required',
      'bento.c7Cta': 'Open in Studio →',
      'bento.nextBadge': 'Now in v0.10.0',
      'bento.nextTitle': 'B2B Quote-to-Cash, Bandit Optimization, Deliverability Ops & Paid Ad Sync',
      'bento.nextDesc': 'Four v0.10.0 pillars: B2B Quote-to-Cash & Overdue Invoice Guard, Multi-Armed Bandit & Live ERP Connected Content, Enterprise Deliverability Ops & 1-Click GDPR/PKE Audit Packs, and Native Paid Ad Audience Sync. Full 74/74 privacy, data-exit, and AES-GCM encryption.',
      'bento.n1Title': 'B2B Quote-to-Cash',
      'bento.n1Desc': 'Overdue Invoice Guard, quote follow-up, soft dunning, and recurring-order renewals.',
      'bento.n2Title': 'Bandit & Live ERP',
      'bento.n2Desc': 'Thompson Sampling with a 10% floor, plus 5 Live ERP blocks and an Email Studio simulator.',
      'bento.n3Title': 'Deliverability & Ads',
      'bento.n3Desc': 'Domain Warmup, Smart Sunset, GDPR/PKE packs, and consent-gated Paid Ad Audience Sync.',
      'arch.eyebrow': 'Architecture Moat',
      'arch.title': 'Why Zero-ETL inside Open Mercato beats bolted-on SaaS',
      'arch.desc': 'Traditional marketing clouds copy a stale slice of your customer table into a separate database. Open Mercato Marketing Automation executes natively on the same CommandBus, event bus, and encrypted PostgreSQL schema.',
      'arch.oldTitle': 'Bolted-on Marketing SaaS',
      'arch.oldBadge': 'Sync Lag & Contact Tax',
      'arch.old1': 'Duplicated customer PII exported to third-party servers — GDPR & DPA overhead.',
      'arch.old2': 'Gross order attribution ignores refunds, cancellations, FX rates, and B2B Won Deals.',
      'arch.old3': 'No send-time WMS check — newsletters keep promoting sold-out SKUs.',
      'arch.old4': 'Per-contact pricing punishes growth with $1,000–$5,000+/mo SaaS tiers.',
      'arch.newTitle': 'Open Mercato Native (Zero-ETL)',
      'arch.newBadge': 'Single Process · Live State',
      'arch.new1': 'Direct access to CRM Person/Company/Deal cards, Sales orders, and WMS stock — zero sync lag.',
      'arch.new2': 'Finance-grade True Net Paid attribution with refunds subtracted and FX conversion.',
      'arch.new3': 'Keyed blind index, PII encryption, RFC 8058 one-click unsubscribe & GDPR export/erasure built in.',
      'arch.new4': 'MIT-licensed module — pay only for your own hosting and ESP/SMS delivery (Resend, Postmark, SES, Twilio).',
      'cmp.eyebrow': 'Honest Comparison',
      'cmp.title': 'How it compares to legacy marketing clouds',
      'cmp.desc': 'No inflated claims — a side-by-side look at architecture, pricing model, revenue accuracy, warehouse awareness, and AI agent parity.',
      'cmp.colCriteria': 'Capability',
      'cmp.native': 'Native',
      'cmp.builtIn': 'Built-in',
      'cmp.realTime': 'Real-time',
      'cmp.r1': 'Zero-ETL Native ERP & CRM',
      'cmp.r1Om': 'Runs inside Open Mercato CRM, Sales, Catalog & WMS',
      'cmp.r1Sync': 'External sync',
      'cmp.r1Hs': 'No native ERP/WMS',
      'cmp.r1Mautic': 'Standalone DB',
      'cmp.r2': 'Pricing / Contact Tax',
      'cmp.r2Om': 'Pay only hosting + ESP/SMS',
      'cmp.r2High': 'Per-profile tiers',
      'cmp.r2Vol': 'Send volume tiers',
      'cmp.r2Mautic': 'Separate infra',
      'cmp.r3': 'B2C Orders + B2B Deals True Net Paid',
      'cmp.r3Om': 'Refunds & cancellations deducted, FX, separated B2C/B2B',
      'cmp.r4': 'Live WMS Send-Time Stock Guardrails',
      'cmp.r4Om': 'Hide/swap OOS SKUs & low-stock badges at send time',
      'cmp.r5': 'Agent-Native MCP & HITL AI Parity',
      'cmp.r5Om': 'Rich HITL diff cards; AI drafts, human publishes',
      'cmp.r6': 'Self-Hosted & Full GDPR / PII Ownership',
      'cmp.r6Om': 'Keyed blind index, PII encryption, RFC 8058, DOI',
      'dx.eyebrow': 'Developer Experience & MCP',
      'dx.title': 'Install in 3 steps. Operate via UI or 82 MCP tools.',
      'dx.desc': 'Every workflow available in the UI has an agent-safe MCP counterpart with strict tenant scoping and human-in-the-loop approval before anything publishes.',
      'dx.installTitle': 'Open Mercato v0.12+ Setup',
      'dx.s1': 'Install & enable the module',
      'dx.s2': 'Configure signing secret & public URL',
      'dx.s3': 'Generate registries & migrate PostgreSQL',
      'dx.cliS1': 'One-command install via create-mercato-module',
      'dx.cliS3': 'Verify readiness & optional webhooks',
      'dx.mcpTitle': 'Agent-Native MCP Playground',
      'dx.scWinback': 'Create Win-back Journey',
      'dx.scRoi': 'Audit Revenue ROI',
      'dx.scStock': 'Draft Stock-Aware Broadcast',
      'demo.eyebrow': 'Full Product Walkthrough',
      'demo.title': 'See v0.10.0 running end-to-end in Open Mercato',
      'demo.desc': 'B2B Quote-to-Cash, Multi-Armed Bandit, Live ERP blocks, Domain Warmup, Smart Sunset, GDPR/PKE packs, and Paid Ad Audience Sync — captured directly from the live module.',
      'cta.title': 'Own your marketing stack. Keep your PII.',
      'cta.desc': 'MIT-licensed, built for Open Mercato v0.12+, and engineered for teams that refuse to pay a SaaS tax on their own customers.',
      'footer.note': 'Native Zero-ETL Module for Open Mercato v0.12+'
    },
    pl: {
      'nav.features': 'Funkcje',
      'nav.architecture': 'Architektura',
      'nav.compare': 'Porównanie',
      'nav.dx': 'MCP i DX',
      'nav.demo': 'Demo',
      'common.copy': 'Kopiuj',
      'common.copied': 'Skopiowano ✓',
      'common.inspect': 'Powiększ ↗',
      'hero.badgeMid': 'Natywny moduł Zero-ETL',
      'hero.badgeRight': 'v0.10.0 Live',
      'hero.title': 'Natywny <span class="accent-word">Marketing Automation</span> Zero-ETL dla Open Mercato',
      'hero.sub': 'Koniec z podatkiem od liczby kontaktów jak w Klaviyo i HubSpot. B2B Quote-to-Cash, optymalizacja Multi-Armed Bandit, Live ERP Connected Content, Domain Warmup, Smart Sunset, paczki audytowe RODO/PKE, synchronizacja odbiorców reklamowych oraz 82 narzędzi MCP bezpośrednio w Twoim self-hosted Open Mercato — z pokryciem prywatności 74/74, data-exit i szyfrowaniem AES-GCM.',
      'hero.watchDemo': 'Zobacz Demo',
      'hero.viewGithub': 'Kod na GitHub',
      'hero.pause': 'Pauza',
      'hero.play': 'Odtwórz',
      'metrics.entities': 'Encji bazy danych',
      'metrics.steps': 'Kroków Journey',
      'metrics.mcp': 'Agentowych narzędzi MCP i AI',
      'metrics.blocks': 'Bloków Email Studio',
      'metrics.templates': 'Szablonów Journey',
      'bento.eyebrow': 'Realne ekrany produktu · v0.10.0',
      'bento.title': 'Wszystko, czego potrzebuje growth, wpięte wprost w ERP i CRM',
      'bento.desc': 'Każdy zrzut ekranu pochodzi bezpośrednio z działającej instancji Open Mercato v0.12+. Kliknij dowolny ekran, aby obejrzeć go w pełnej rozdzielczości.',
      'bento.tabAll': 'Wszystkie',
      'bento.tabStudio': 'Studio i Ścieżki',
      'bento.tabRevenue': 'Przychód i WMS',
      'bento.tabAi': 'CRM, AI i v0.9',
      'bento.hint': 'Kliknij ekran, aby otworzyć lightbox · ← / → nawigacja',
      'bento.c1Title': 'Ochrona przy przeterminowanych fakturach',
      'bento.c1Desc': 'Wstrzymuj wysyłki promocyjne, gdy klient ma nieopłaconą fakturę po terminie, i przepuszczaj komunikaty transakcyjne, dunning oraz DOI.',
      'bento.c2Title': 'Multi-Armed Bandit',
      'bento.c2Desc': 'Przesuwaj ruch splitu do prowadzącego wariantu, zachowaj 10% eksploracji i zablokuj zwycięzcę z audytowalną historią wag.',
      'bento.c3Title': 'Live ERP Connected Content',
      'bento.c3Desc': 'Wstawiaj bloki oferty, faktury, przesyłki, odnowienia i SKU do Email Studio i podglądaj tryby Przykład, Fallback oraz Prawdziwy kontakt.',
      'bento.c4Title': 'Rozgrzewanie domeny',
      'bento.c4Desc': 'Zwiększaj dzienny wolumen na kanał wysyłki z hamulcami bounce i spam, a potem wstrzymuj lub wznawiaj plan z listy.',
      'bento.c5Title': 'Smart Sunset',
      'bento.c5Desc': 'Wykrywaj nieaktywne kontakty, ignoruj otwarcia Apple MPP poniżej 2 sekund i sprawdzaj wpływ na sucho przed wyciszeniem.',
      'bento.c6Title': 'Paczki audytowe 1-klik',
      'bento.c6Desc': 'Generuj podpisane paczki dowodowe RODO/PKE dla jednego kontaktu lub całej organizacji i po usunięciu zachowuj tylko hashe legal_retention.',
      'bento.c7Title': 'Synchronizacja odbiorców reklamowych',
      'bento.c7Desc': 'Synchronizuj zahashowane odbiorców ze zgodą ads do Meta, Google, LinkedIn lub podpisanego webhooka; Activate i Run now zawsze zatwierdza człowiek.',
      'bento.c7Guard': 'AI nie publikuje samo · Wymagana zgoda człowieka',
      'bento.c7Cta': 'Otwórz w Studio →',
      'bento.nextBadge': 'Już w v0.10.0',
      'bento.nextTitle': 'B2B Quote-to-Cash, Bandit, Deliverability i Paid Ad Sync',
      'bento.nextDesc': 'Cztery filary v0.10.0: B2B Quote-to-Cash i Overdue Invoice Guard, Multi-Armed Bandit i Live ERP Connected Content, Enterprise Deliverability Ops i paczki audytowe RODO/PKE oraz natywna synchronizacja odbiorców reklamowych. Pełne pokrycie prywatności 74/74, data-exit i szyfrowanie AES-GCM.',
      'bento.n1Title': 'B2B Quote-to-Cash',
      'bento.n1Desc': 'Overdue Invoice Guard, follow-up wycen, miękki dunning i odnowienia zamówień cyklicznych.',
      'bento.n2Title': 'Bandit i Live ERP',
      'bento.n2Desc': 'Próbkowanie Thompsona z progiem 10% oraz 5 bloków Live ERP i symulator w Email Studio.',
      'bento.n3Title': 'Dostarczalność i reklamy',
      'bento.n3Desc': 'Domain Warmup, Smart Sunset, paczki RODO/PKE i synchronizacja odbiorców reklamowych ze zgodą.',
      'arch.eyebrow': 'Przewaga architektoniczna',
      'arch.title': 'Dlaczego natywne Zero-ETL wygrywa z doklejanym SaaS-em',
      'arch.desc': 'Klasyczne platformy kopiują nieaktualny wycinek tabeli klientów do zewnętrznej chmury. Open Mercato Marketing Automation działa w tym samym procesie, na tym samym CommandBusie, event busie i szyfrowanej bazie PostgreSQL.',
      'arch.oldTitle': 'Doklejany SaaS marketingowy',
      'arch.oldBadge': 'Opóźnienia syncu i podatek od kontaktów',
      'arch.old1': 'Kopiowanie danych osobowych PII na zewnętrzne serwery — ciężar RODO i umów powierzenia.',
      'arch.old2': 'Atrybucja brutto ignoruje zwroty, anulacje, kursy walut FX oraz wygrane deale B2B.',
      'arch.old3': 'Brak kontroli stanu WMS przy wysyłce — newslettery promują wyprzedane produkty.',
      'arch.old4': 'Opłata za liczbę profili karze za wzrost rachunkami $1 000–$5 000+/mies.',
      'arch.newTitle': 'Open Mercato Native (Zero-ETL)',
      'arch.newBadge': 'Jeden proces · Dane na żywo',
      'arch.new1': 'Bezpośredni dostęp do kart CRM (Osoba/Firma/Deal), zamówień Sales i stanów WMS — zero opóźnień.',
      'arch.new2': 'Finansowa atrybucja True Net Paid z odjęciem zwrotów i przeliczeniem walut FX.',
      'arch.new3': 'Szyfrowanie PII, blind index, wypisanie 1-klik RFC 8058 oraz eksport/usunięcie RODO w standardzie.',
      'arch.new4': 'Licencja MIT — płacisz wyłącznie za własny serwer i wysyłkę ESP/SMS (Resend, Postmark, SES, Twilio).',
      'cmp.eyebrow': 'Konkretne porównanie',
      'cmp.title': 'Porównanie z zewnętrznymi platformami marketingowymi',
      'cmp.desc': 'Bez marketingowego lania wody — zestawienie architektury, modelu cenowego, dokładności przychodu, kontroli magazynu i gotowości agentowej MCP.',
      'cmp.colCriteria': 'Kryterium',
      'cmp.native': 'Natywnie',
      'cmp.builtIn': 'Wbudowane',
      'cmp.realTime': 'W czasie rzeczywistym',
      'cmp.r1': 'Zero-ETL Natywny ERP i CRM',
      'cmp.r1Om': 'Działa wewnątrz Open Mercato CRM, Sales, Catalog i WMS',
      'cmp.r1Sync': 'Zewnętrzny sync',
      'cmp.r1Hs': 'Brak natywnego ERP/WMS',
      'cmp.r1Mautic': 'Osobna baza',
      'cmp.r2': 'Cennik / Podatek od kontaktów',
      'cmp.r2Om': 'Tylko hosting + ESP/SMS',
      'cmp.r2High': 'Progi za kontakty',
      'cmp.r2Vol': 'Progi za wysyłki',
      'cmp.r2Mautic': 'Osobna infrastruktura',
      'cmp.r3': 'B2C Orders + B2B Deals True Net Paid',
      'cmp.r3Om': 'Odjęte zwroty i anulacje, FX, rozdział B2C/B2B',
      'cmp.r4': 'Live WMS Stock Guardrails przy wysyłce',
      'cmp.r4Om': 'Ukrycie/podmiana braków i badge low-stock przy wysyłce',
      'cmp.r5': 'Parytet Agent-Native MCP i HITL AI',
      'cmp.r5Om': 'Karty z diffem HITL; AI szkicuje, człowiek publikuje',
      'cmp.r6': 'Self-Hosted i pełna własność RODO / PII',
      'cmp.r6Om': 'Blind index, szyfrowanie PII, RFC 8058, Double Opt-In',
      'dx.eyebrow': 'Developer Experience i MCP',
      'dx.title': 'Instalacja w 3 krokach. Obsługa przez UI lub 82 narzędzi MCP.',
      'dx.desc': 'Każdy przepływ dostępny w interfejsie ma swój bezpieczny odpowiednik MCP ze ścisłą izolacją tenanta i zatwierdzaniem Human-in-the-Loop przed publikacją.',
      'dx.installTitle': 'Instalacja w Open Mercato v0.12+',
      'dx.s1': 'Zainstaluj i włącz moduł',
      'dx.s2': 'Ustaw klucz podpisujący i publiczny URL',
      'dx.s3': 'Wygeneruj rejestry i uruchom migracje PostgreSQL',
      'dx.cliS1': 'Instalacja jedną komendą przez create-mercato-module',
      'dx.cliS3': 'Sprawdź gotowość i opcjonalne webhooki',
      'dx.mcpTitle': 'Interaktywny podgląd MCP',
      'dx.scWinback': 'Utwórz ścieżkę Win-back',
      'dx.scRoi': 'Audytuj przychód ROI',
      'dx.scStock': 'Szkicuj broadcast z WMS',
      'demo.eyebrow': 'Pełne demo produktu',
      'demo.title': 'Zobacz v0.10.0 działające end-to-end w Open Mercato',
      'demo.desc': 'B2B Quote-to-Cash, Multi-Armed Bandit, bloki Live ERP, Domain Warmup, Smart Sunset, paczki RODO/PKE i synchronizacja odbiorców reklamowych — nagrane prosto z żywego modułu.',
      'cta.title': 'Posiadaj swój stack marketingowy. Zachowaj pełne PII.',
      'cta.desc': 'Licencja MIT, natywnie pod Open Mercato v0.12+, zbudowane dla zespołów, które nie chcą płacić podatku SaaS od własnych klientów.',
      'footer.note': 'Natywny moduł Zero-ETL dla Open Mercato v0.12+'
    }
  };

  /* ========================================================================
     2. Gallery Data (7 Real Verified v0.10.0 Screenshots)
     ======================================================================== */
  const GALLERY = [
    {
      src: '../screenshots/v0.9.0/01-settings-invoice-guard.png',
      title: { en: 'Overdue Invoice Guard', pl: 'Ochrona przy przeterminowanych fakturach' },
      caption: { en: 'Pause promotional sends while overdue invoices remain unpaid.', pl: 'Wstrzymaj wysyłki promocyjne, dopóki faktury po terminie pozostają nieopłacone.' }
    },
    {
      src: '../screenshots/v0.9.0/03-campaigns-bandit.png',
      title: { en: 'Multi-Armed Bandit', pl: 'Multi-Armed Bandit' },
      caption: { en: 'Thompson Sampling weights, 10% exploration floor, and weight history.', pl: 'Wagi próbkowania Thompsona, próg eksploracji 10% i historia wag.' }
    },
    {
      src: '../screenshots/v0.9.0/04-email-studio-erp-blocks.png',
      title: { en: 'Live ERP Connected Content', pl: 'Live ERP Connected Content' },
      caption: { en: 'Quote, invoice, shipment, renewal, and live SKU blocks with an ERP simulator.', pl: 'Bloki oferty, faktury, przesyłki, odnowienia i SKU z symulatorem ERP.' }
    },
    {
      src: '../screenshots/v0.9.0/05-deliverability-warmup.png',
      title: { en: 'Domain Warmup', pl: 'Rozgrzewanie domeny' },
      caption: { en: 'Daily volume ramp with bounce and spam safety brakes.', pl: 'Dzienny ramp wolumenu z hamulcami bounce i spam.' }
    },
    {
      src: '../screenshots/v0.9.0/06-deliverability-sunset.png',
      title: { en: 'Smart Sunset', pl: 'Smart Sunset' },
      caption: { en: 'Inactivity policy with Apple MPP filtering and dry-run preview.', pl: 'Polityka nieaktywności z filtrem Apple MPP i podglądem na sucho.' }
    },
    {
      src: '../screenshots/v0.9.0/07-privacy-compliance-audit.png',
      title: { en: '1-Click Audit Packs', pl: 'Paczki audytowe 1-klik' },
      caption: { en: 'Signed GDPR/PKE proof packs and legal-retention hashes.', pl: 'Podpisane paczki dowodowe RODO/PKE i hashe legal-retention.' }
    },
    {
      src: '../screenshots/v0.9.0/08-ad-sync.png',
      title: { en: 'Paid Ad Audience Sync', pl: 'Synchronizacja odbiorców reklamowych' },
      caption: { en: 'Consent-gated hashed audiences for Meta, Google, LinkedIn, and signed webhooks.', pl: 'Zahashowane odbiorcy ze zgodą ads dla Meta, Google, LinkedIn i podpisanych webhooków.' }
    },
    {
      src: '../screenshots/v0.10.0/01-channels-email-configured.png',
      title: { en: 'One-Click Email Providers', pl: 'Dostawcy e-mail jednym kliknięciem' },
      caption: { en: 'Masked credentials, connection tests, and live DNS checks.', pl: 'Zamaskowane dane logowania, testy połączenia i żywe sprawdzenia DNS.' }
    },
    {
      src: '../screenshots/v0.10.0/03-ecosystem-slack-teams.png',
      title: { en: 'Slack and Teams Connectors', pl: 'Konektory Slack i Teams' },
      caption: { en: 'Block Kit and Adaptive Card journey notifications.', pl: 'Powiadomienia podróży Block Kit i Adaptive Card.' }
    },
    {
      src: '../screenshots/v0.10.0/05-extensions-inspector.png',
      title: { en: 'Public SDK Inspector', pl: 'Inspektor publicznego SDK' },
      caption: { en: 'Registered custom steps, blocks, channels, and segment sources.', pl: 'Zarejestrowane niestandardowe kroki, bloki, kanały i źródła segmentów.' }
    },
    {
      src: '../screenshots/v0.10.0/06b-analytics-ga4-posthog-configured.png',
      title: { en: 'GA4, PostHog and Global UTM', pl: 'GA4, PostHog i globalne UTM' },
      caption: { en: 'Consent-aware analytics bridges and a live UTM preview.', pl: 'Mostki analityczne respektujące zgody i żywy podgląd UTM.' }
    }
  ];

  /* ========================================================================
     3. Interactive MCP Playground Scenarios (100% Real Tool Names)
     ======================================================================== */
  const MCP_SCENARIOS = {
    winback: {
      prompt: {
        en: 'Draft a 2-step win-back journey for At-Risk RFM customers who have no open B2B deal.',
        pl: 'Przygotuj 2-krokową ścieżkę win-back dla klientów RFM At-Risk bez otwartego deala B2B.'
      },
      calls: [
        { name: 'marketing_automation.list_rfm_segments', args: '{ "bucket": "at_risk" }' },
        { name: 'marketing_automation.create_campaign', args: '{ "name": "At-Risk Win-back", "activeDealGuard": true, "enabled": false }' },
        { name: 'marketing_automation.save_campaign_graph', args: '{ "steps": ["send_email", "wait:3d", "if_else:ordered", "send_sms"] }' }
      ],
      resultTitle: { en: 'HITL Card: marketing_automation:campaign (Draft)', pl: 'Karta HITL: marketing_automation:campaign (Szkic)' },
      diff: '+ Trigger: rfm.segment_changed (→ At-Risk) · + Active-Deal Guard ON · Est. 26 contacts',
      guard: { en: 'Status: Draft only. Agent cannot enable or send until a human clicks Publish in Studio.', pl: 'Status: Tylko szkic. Agent nie może włączyć ani wysłać kampanii bez kliknięcia Opublikuj przez człowieka.' }
    },
    roi: {
      prompt: {
        en: 'Compare last-30d True Net Paid revenue for B2C Orders vs B2B Won Deals and check our latest A/B broadcast.',
        pl: 'Porównaj przychód True Net Paid z ostatnich 30 dni (B2C Orders vs B2B Won Deals) i sprawdź ostatni test A/B.'
      },
      calls: [
        { name: 'marketing_automation.get_revenue_attribution', args: '{ "model": "last_touch", "windowDays": 30, "mode": "true_net_paid" }' },
        { name: 'marketing_automation.get_ab_revenue_comparison', args: '{ "broadcastId": "latest", "metric": "true_net_paid" }' }
      ],
      resultTitle: { en: 'Verified Finance-Grade ROI Summary', pl: 'Zweryfikowane podsumowanie ROI' },
      diff: 'B2B Won Deals: 96,000.00 USD (separated) · Refunds & cancelled excluded · A/B Variant A leads (54.2% OR)',
      guard: { en: 'Read-only analytics tools with strict tenant & currency FX transparency.', pl: 'Narzędzia analityczne read-only ze ścisłą izolacją tenanta i przejrzystością kursów FX.' }
    },
    stock: {
      prompt: {
        en: 'Create a restock broadcast for Ethiopia Yirgacheffe 250g and hide the product card if WMS stock hits 0.',
        pl: 'Utwórz szkic broadcastu dla Ethiopia Yirgacheffe 250g i ukryj kartę produktu, jeśli stan WMS spadnie do 0.'
      },
      calls: [
        { name: 'marketing_automation.list_product_watches', args: '{ "sku": "NRC-ETH-YIRG-250", "type": "back_in_stock" }' },
        { name: 'marketing_automation.create_broadcast', args: '{ "name": "Restock: Ethiopia Yirgacheffe", "status": "draft" }' },
        { name: 'marketing_automation.configure_stock_guardrails', args: '{ "onOutOfStock": "hide_block", "lowStockThreshold": 5 }' }
      ],
      resultTitle: { en: 'HITL Card: marketing_automation:broadcast (Draft)', pl: 'Karta HITL: marketing_automation:broadcast (Szkic)' },
      diff: '+ Live WMS Guardrail: hide_block on OOS · + Low-stock badge (≤ 5 units) · 12 waiting watchers',
      guard: { en: 'Ready for review in Email Studio. Mass send always requires human confirmation.', pl: 'Gotowe do przeglądu w Email Studio. Masowa wysyłka zawsze wymaga potwierdzenia człowieka.' }
    }
  };

  let currentLang = 'en';
  let currentScenario = 'winback';
  let lbIndex = 0;

  /* ========================================================================
     4. Language Switching (EN default, instant PL toggle)
     ======================================================================== */
  function applyLang(lang) {
    currentLang = lang === 'pl' ? 'pl' : 'en';
    document.documentElement.setAttribute('lang', currentLang);
    try { localStorage.setItem('om-ma-lang', currentLang); } catch (e) {}

    const dict = I18N[currentLang];
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.getAttribute('data-i18n');
      if (dict[key]) el.textContent = dict[key];
    });
    document.querySelectorAll('[data-i18n-html]').forEach(el => {
      const key = el.getAttribute('data-i18n-html');
      if (dict[key]) el.innerHTML = dict[key];
    });

    document.querySelectorAll('.lang-btn').forEach(btn => {
      const active = btn.getAttribute('data-lang') === currentLang;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    renderMcpScenario(currentScenario);
    if (document.getElementById('lightbox').classList.contains('open')) {
      renderLightbox();
    }
  }

  document.querySelectorAll('.lang-btn').forEach(btn => {
    btn.addEventListener('click', () => applyLang(btn.getAttribute('data-lang')));
  });

  /* ========================================================================
     5. Theme Switching (Dark default, crisp Light mode)
     ======================================================================== */
  const themeBtn = document.getElementById('themeToggle');
  function syncThemeIcon() {
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    themeBtn.querySelector('.icon-sun').style.display = isLight ? 'none' : 'block';
    themeBtn.querySelector('.icon-moon').style.display = isLight ? 'block' : 'none';
  }
  syncThemeIcon();

  themeBtn.addEventListener('click', () => {
    const next = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', next);
    try { localStorage.setItem('om-ma-theme', next); } catch (e) {}
    syncThemeIcon();
  });

  /* ========================================================================
     6. Mobile Drawer
     ======================================================================== */
  const mobileBtn = document.getElementById('mobileMenuBtn');
  const mobileDrawer = document.getElementById('mobileDrawer');
  mobileBtn.addEventListener('click', () => {
    const open = mobileDrawer.classList.toggle('open');
    mobileBtn.setAttribute('aria-expanded', String(open));
  });
  mobileDrawer.querySelectorAll('a').forEach(a => {
    a.addEventListener('click', () => {
      mobileDrawer.classList.remove('open');
      mobileBtn.setAttribute('aria-expanded', 'false');
    });
  });

  /* ========================================================================
     7. Hero Video Play / Pause
     ======================================================================== */
  const heroVideo = document.getElementById('heroVideo');
  const heroVideoToggle = document.getElementById('heroVideoToggle');
  const heroVideoLabel = document.getElementById('heroVideoLabel');
  heroVideoToggle.addEventListener('click', () => {
    if (heroVideo.paused) {
      heroVideo.play().catch(() => {});
      heroVideoLabel.setAttribute('data-i18n', 'hero.pause');
      heroVideoLabel.textContent = I18N[currentLang]['hero.pause'];
    } else {
      heroVideo.pause();
      heroVideoLabel.setAttribute('data-i18n', 'hero.play');
      heroVideoLabel.textContent = I18N[currentLang]['hero.play'];
    }
  });

  /* ========================================================================
     8. Copy-to-Clipboard Buttons
     ======================================================================== */
  document.querySelectorAll('.copy-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const text = btn.getAttribute('data-copy') || '';
      try {
        await navigator.clipboard.writeText(text);
      } catch (e) {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      const span = btn.querySelector('span');
      btn.classList.add('copied');
      if (span) span.textContent = I18N[currentLang]['common.copied'];
      setTimeout(() => {
        btn.classList.remove('copied');
        if (span) span.textContent = I18N[currentLang]['common.copy'];
      }, 1800);
    });
  });

  /* ========================================================================
     9. Bento Filter Tabs + Mouse Spotlight
     ======================================================================== */
  document.querySelectorAll('.filter-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      const filter = tab.getAttribute('data-filter');
      document.querySelectorAll('.filter-tab').forEach(t => t.classList.toggle('active', t === tab));
      document.querySelectorAll('.bento-card').forEach(card => {
        const cats = (card.getAttribute('data-cat') || '').split(' ');
        const show = filter === 'all' || cats.includes(filter);
        card.classList.toggle('hidden-card', !show);
      });
    });
  });

  document.querySelectorAll('.bento-card').forEach(card => {
    card.addEventListener('mousemove', e => {
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--mouse-x', (e.clientX - rect.left) + 'px');
      card.style.setProperty('--mouse-y', (e.clientY - rect.top) + 'px');
    });
  });

  /* ========================================================================
     10. Install Tabs (Yarn / CLI) & MCP Interactive Playground
     ======================================================================== */
  document.querySelectorAll('[data-install]').forEach(btn => {
    btn.addEventListener('click', () => {
      const mode = btn.getAttribute('data-install');
      document.querySelectorAll('[data-install]').forEach(b => b.classList.toggle('active', b === btn));
      document.getElementById('installYarn').style.display = mode === 'yarn' ? 'flex' : 'none';
      document.getElementById('installCli').style.display = mode === 'cli' ? 'flex' : 'none';
    });
  });

  function renderMcpScenario(key) {
    currentScenario = key;
    const sc = MCP_SCENARIOS[key];
    const term = document.getElementById('mcpTerminal');
    const callsHtml = sc.calls.map(c =>
      '<div class="mcp-call"><div class="mcp-call-name">' + c.name + '</div><div class="mcp-call-args">' + c.args + '</div></div>'
    ).join('');

    term.innerHTML =
      '<div class="mcp-prompt-bubble">' +
        '<div class="mcp-prompt-label">Prompt · Claude Code / Open Mercato AI Assistant</div>' +
        '<div>' + sc.prompt[currentLang] + '</div>' +
      '</div>' +
      '<div class="mcp-calls">' + callsHtml + '</div>' +
      '<div class="mcp-result-card">' +
        '<div class="mcp-result-top"><span>' + sc.resultTitle[currentLang] + '</span><span class="tag tag-emerald">HITL</span></div>' +
        '<div class="mcp-result-diff">' + sc.diff + '</div>' +
        '<div class="mcp-result-guard">' + sc.guard[currentLang] + '</div>' +
      '</div>';
  }

  document.querySelectorAll('.mcp-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.mcp-tab').forEach(b => b.classList.toggle('active', b === btn));
      renderMcpScenario(btn.getAttribute('data-scenario'));
    });
  });

  /* ========================================================================
     11. Lightbox Modal with Keyboard Support (Esc, ArrowLeft, ArrowRight)
     ======================================================================== */
  const lb = document.getElementById('lightbox');
  const lbImg = document.getElementById('lbImg');
  const lbTitle = document.getElementById('lbTitle');
  const lbCounter = document.getElementById('lbCounter');
  const lbCaption = document.getElementById('lbCaption');

  function renderLightbox() {
    const item = GALLERY[lbIndex];
    lbImg.src = item.src;
    lbImg.alt = item.title[currentLang];
    lbTitle.textContent = item.title[currentLang];
    lbCounter.textContent = '  (' + (lbIndex + 1) + ' / ' + GALLERY.length + ')';
    lbCaption.textContent = item.caption[currentLang];
  }

  function openLightbox(idx) {
    lbIndex = (idx + GALLERY.length) % GALLERY.length;
    renderLightbox();
    lb.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function closeLightbox() {
    lb.classList.remove('open');
    document.body.style.overflow = '';
  }

  document.querySelectorAll('[data-lightbox-index]').forEach(el => {
    const open = () => openLightbox(Number(el.getAttribute('data-lightbox-index')));
    el.addEventListener('click', open);
    el.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        open();
      }
    });
  });

  document.getElementById('lbPrev').addEventListener('click', () => openLightbox(lbIndex - 1));
  document.getElementById('lbNext').addEventListener('click', () => openLightbox(lbIndex + 1));
  document.getElementById('lbClose').addEventListener('click', closeLightbox);
  lb.addEventListener('click', e => { if (e.target === lb) closeLightbox(); });

  document.addEventListener('keydown', e => {
    if (!lb.classList.contains('open')) return;
    if (e.key === 'Escape') closeLightbox();
    if (e.key === 'ArrowLeft') openLightbox(lbIndex - 1);
    if (e.key === 'ArrowRight') openLightbox(lbIndex + 1);
  });

  /* Initial Hydration (Default EN, or saved preference) */
  let initLang = 'en';
  try {
    const savedLang = localStorage.getItem('om-ma-lang');
    if (savedLang === 'pl' || savedLang === 'en') initLang = savedLang;
  } catch (e) {}
  applyLang(initLang);
})();
