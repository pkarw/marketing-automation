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
      'hero.badgeRight': 'v0.6.0 Live',
      'hero.title': 'Zero-ETL Native <span class="accent-word">Marketing Automation</span> for Open Mercato',
      'hero.sub': 'Stop paying the Klaviyo & HubSpot contact tax. Run visual email studios, multi-step journeys, B2C + B2B True Net Paid revenue attribution, live WMS stock guardrails, and 37 agent-native MCP tools directly inside your self-hosted Open Mercato app — with 100% GDPR/PII ownership.',
      'hero.watchDemo': 'Watch Demo',
      'hero.viewGithub': 'View on GitHub',
      'hero.pause': 'Pause',
      'hero.play': 'Play',
      'metrics.entities': 'Database entities',
      'metrics.steps': 'Journey steps',
      'metrics.mcp': 'Agent-native MCP & AI tools',
      'metrics.blocks': 'Email Studio blocks',
      'metrics.templates': 'Journey templates',
      'bento.eyebrow': 'Real Product Screens · v0.6.0',
      'bento.title': 'Everything your growth team needs, wired directly to ERP & CRM',
      'bento.desc': 'Every screenshot below is captured straight from Open Mercato v0.12+. Click any screen to inspect it at full resolution.',
      'bento.tabAll': 'All',
      'bento.tabStudio': 'Studio & Journeys',
      'bento.tabRevenue': 'Revenue & WMS',
      'bento.tabAi': 'CRM, AI & Next',
      'bento.hint': 'Click any screen for full-res lightbox · ← / → to browse',
      'bento.c1Title': 'Visual Email Studio & Live WMS Stock Guardrails',
      'bento.c1Desc': 'Drag-and-drop block editor with Brand Kit, 5 languages, and live warehouse stock checks at send time. Simulate In stock / Low stock / Out of stock right on the canvas — automatically hide or swap sold-out SKUs before delivery.',
      'bento.c2Title': 'Visual Journey Builder with Dry-Run Preview',
      'bento.c2Desc': 'Orchestrate Email, SMS, CRM deals/tasks/notes, HTTP/Webhooks (SSRF-guarded), if/else branches, wait-for-event, quiet hours, and per-customer timeline previews before enabling.',
      'bento.c3Title': 'True Net Paid Revenue Attribution (B2C + B2B)',
      'bento.c3Desc': 'Subtracts refunds and cancelled orders with multi-currency FX conversion. Strictly separates B2C Orders and B2B Won Deals so the same customer is never double-counted.',
      'bento.c4Title': 'Native CRM Marketing Tab, ABM & Sales-Reply Auto-Pause',
      'bento.c4Desc': 'Injected straight into Open Mercato Person, Company & Deal cards. Tracks buying-group roles, Active-Deal Smart Guard, and auto-pauses journeys the second a prospect replies to sales.',
      'bento.c5Title': 'Back-in-Stock & Price-Drop 2.0',
      'bento.c5Desc': 'Event-driven WMS restock alerts with batch throttle and live catalog price-drop triggers — zero polling scripts.',
      'bento.c6Title': 'A/B Winner by True Net Paid & RFM',
      'bento.c6Desc': 'Pick broadcast winners by actual net revenue and RPR, paired with live RFM segments (VIP, Loyal, At-Risk, Hibernating).',
      'bento.c7Title': 'AI Marketing Copilot with Diff & Safety',
      'bento.c7Desc': '4 rich interactive cards in Open Mercato AI Assistant. AI drafts campaigns, broadcasts, forms & segments with a visual diff — humans always click Publish.',
      'bento.c7Guard': 'AI cannot publish · Human approval required',
      'bento.c7Cta': 'Open in Studio →',
      'bento.nextBadge': 'Now in v0.6.0',
      'bento.nextTitle': 'Native 1:1 Coupons, Email Studio 2.0 & Customer Portal Messaging',
      'bento.nextDesc': 'Extending the zero-ETL moat into full-lifecycle checkout recovery, dynamic single-use promo codes, conditional email blocks, and in-portal customer banners.',
      'bento.n1Title': '1:1 Dynamic Coupons',
      'bento.n1Desc': 'Issue Promotion Code step + Abandoned Cart & Failed Checkout recovery + coupon ROI.',
      'bento.n2Title': 'Email Studio 2.0',
      'bento.n2Desc': 'Conditional block visibility (Show only if…), Cart Summary block & Media Library picker.',
      'bento.n3Title': 'Portal In-App & Service Guard',
      'bento.n3Desc': 'portal:dashboard:before banners, Self-Service Preference Center, Service Guard & Staff Push.',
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
      'dx.title': 'Install in 3 steps. Operate via UI or 37 MCP tools.',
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
      'demo.title': 'See v0.6.0 running end-to-end in Open Mercato',
      'demo.desc': 'Revenue attribution, Live WMS Stock Guardrails, CRM Marketing Tab, ABM Buying-Group, Sales-Reply Auto-Pause, and AI Copilot — captured directly from the live module.',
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
      'hero.badgeRight': 'v0.6.0 Live',
      'hero.title': 'Natywny <span class="accent-word">Marketing Automation</span> Zero-ETL dla Open Mercato',
      'hero.sub': 'Koniec z podatkiem od liczby kontaktów jak w Klaviyo i HubSpot. Wizualny Email Studio, ścieżki Journey, atrybucja True Net Paid dla B2C + B2B, Live WMS Stock Guardrails oraz 37 narzędzi MCP bezpośrednio w Twoim self-hosted Open Mercato — ze 100% własnością danych i szyfrowaniem RODO/PII.',
      'hero.watchDemo': 'Zobacz Demo',
      'hero.viewGithub': 'Kod na GitHub',
      'hero.pause': 'Pauza',
      'hero.play': 'Odtwórz',
      'metrics.entities': 'Encji bazy danych',
      'metrics.steps': 'Kroków Journey',
      'metrics.mcp': 'Agentowych narzędzi MCP i AI',
      'metrics.blocks': 'Bloków Email Studio',
      'metrics.templates': 'Szablonów Journey',
      'bento.eyebrow': 'Realne ekrany produktu · v0.6.0',
      'bento.title': 'Wszystko, czego potrzebuje growth, wpięte wprost w ERP i CRM',
      'bento.desc': 'Każdy zrzut ekranu pochodzi bezpośrednio z działającej instancji Open Mercato v0.12+. Kliknij dowolny ekran, aby obejrzeć go w pełnej rozdzielczości.',
      'bento.tabAll': 'Wszystkie',
      'bento.tabStudio': 'Studio i Ścieżki',
      'bento.tabRevenue': 'Przychód i WMS',
      'bento.tabAi': 'CRM, AI i v0.6',
      'bento.hint': 'Kliknij ekran, aby otworzyć lightbox · ← / → nawigacja',
      'bento.c1Title': 'Visual Email Studio i Live WMS Stock Guardrails',
      'bento.c1Desc': 'Edytor blokowy drag & drop z Brand Kitem, 5 językami i kontrolą stanów magazynowych WMS w momencie wysyłki. Symuluj In stock / Low stock / Out of stock na canvasie — automatycznie ukryj lub podmień wyprzedane SKU przed wysyłką.',
      'bento.c2Title': 'Journey Builder 2.0 z symulacją dla klienta',
      'bento.c2Desc': 'Orkiestruj Email, SMS, akcje CRM (deal/zadanie/notatka), HTTP/Webhook (z ochroną SSRF), rozgałęzienia if/else, wait-for-event, ciszę nocną i podgląd osi czasu przed włączeniem.',
      'bento.c3Title': 'Atrybucja True Net Paid Revenue (B2C + B2B)',
      'bento.c3Desc': 'Odejmuje zwroty i anulowane zamówienia z konwersją wielowalutową FX. Rozdziela B2C Orders od B2B Won Deals, aby nigdy nie liczyć tego samego klienta podwójnie.',
      'bento.c4Title': 'Natywna zakładka Marketing w CRM, ABM i Auto-Pauza',
      'bento.c4Desc': 'Wstrzykiwana wprost na karty Osoby, Firmy i Deala w Open Mercato. Obsługuje role grupy zakupowej ABM, Active-Deal Smart Guard i automatyczną pauzę po odpowiedzi klienta do handlowca.',
      'bento.c5Title': 'Back-in-Stock i Price-Drop 2.0',
      'bento.c5Desc': 'Zdarzeniowe alerty powrotu towaru na magazyn WMS z batch throttle oraz wyzwalacze obniżki cen z katalogu — zero skryptów pollingowych.',
      'bento.c6Title': 'Zwycięzca A/B wg Przychodu Netto i RFM',
      'bento.c6Desc': 'Wybieraj zwycięzcę kampanii A/B na podstawie True Net Paid Revenue i RPR w parze z segmentacją RFM (VIP, Loyal, At-Risk, Hibernating).',
      'bento.c7Title': 'AI Marketing Copilot z diffem i HITL',
      'bento.c7Desc': '4 bogate karty w Asystencie AI Open Mercato. AI przygotowuje szkic kampanii, broadcastu, formularza i segmentu z diffem — publikację zawsze zatwierdza człowiek.',
      'bento.c7Guard': 'AI nie publikuje samo · Wymagana zgoda człowieka',
      'bento.c7Cta': 'Otwórz w Studio →',
      'bento.nextBadge': 'Już w v0.6.0',
      'bento.nextTitle': 'Natywne kupony 1:1, Email Studio 2.0 i komunikacja w Portalu Klienta',
      'bento.nextDesc': 'Rozszerzamy przewagę Zero-ETL o pełne odzyskiwanie porzuconych koszyków, jednorazowe kody rabatowe, bloki warunkowe i natywne banery w Portalu Klienta.',
      'bento.n1Title': 'Dynamiczne kupony 1:1',
      'bento.n1Desc': 'Krok Issue Promotion Code + odzyskiwanie porzuconych koszyków i checkoutów + atrybucja kuponów.',
      'bento.n2Title': 'Email Studio 2.0',
      'bento.n2Desc': 'Warunkowa widoczność bloków (Pokaż tylko gdy…), blok Cart Summary i wizualny Media Library Picker.',
      'bento.n3Title': 'Portal In-App i Service Guard',
      'bento.n3Desc': 'Banery portal:dashboard:before, Centrum Preferencji zgód, Service Guard dla zwrotów/reklamacji i Staff Push.',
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
      'dx.title': 'Instalacja w 3 krokach. Obsługa przez UI lub 37 narzędzi MCP.',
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
      'demo.title': 'Zobacz v0.6.0 działające end-to-end w Open Mercato',
      'demo.desc': 'Atrybucja przychodu, Live WMS Stock Guardrails, zakładka Marketing w CRM, ABM Buying-Group, Sales-Reply Auto-Pause oraz AI Copilot — nagrane prosto z żywego modułu.',
      'cta.title': 'Posiadaj swój stack marketingowy. Zachowaj pełne PII.',
      'cta.desc': 'Licencja MIT, natywnie pod Open Mercato v0.12+, zbudowane dla zespołów, które nie chcą płacić podatku SaaS od własnych klientów.',
      'footer.note': 'Natywny moduł Zero-ETL dla Open Mercato v0.12+'
    }
  };

  /* ========================================================================
     2. Gallery Data (8 Real Verified v0.6.0 Screenshots)
     ======================================================================== */
  const GALLERY = [
    {
      src: '../screenshots/v0.6.0/03-email-studio-coupon-cart-summary.png',
      title: { en: 'Visual Email Studio & Live WMS Stock Guardrails', pl: 'Visual Email Studio i Live WMS Stock Guardrails' },
      caption: { en: 'Drag-and-drop blocks, Brand Kit, 5 locales, and real-time WMS stock simulation (In stock / Low stock / Out of stock).', pl: 'Edytor blokowy, Brand Kit, 5 języków oraz symulator stanów WMS na żywo (In stock / Low stock / Out of stock).' }
    },
    {
      src: '../screenshots/v0.6.0/01-issue-promotion-code-inspector.png',
      title: { en: 'Journey Builder 2.0', pl: 'Journey Builder 2.0' },
      caption: { en: '17 visual steps including CRM actions, SMS, HTTP/Webhooks, send rules, quiet hours, and per-customer dry-run preview.', pl: '17 kroków w tym akcje CRM, SMS, HTTP/Webhook, reguły wysyłki, cisza nocna i podgląd dla pojedynczego klienta.' }
    },
    {
      src: '../screenshots/v0.6.0/02-revenue-coupon-attribution.png',
      title: { en: 'True Net Paid Revenue Attribution (B2C + B2B)', pl: 'Atrybucja True Net Paid Revenue (B2C + B2B)' },
      caption: { en: 'First-touch / Last-touch / Linear attribution subtracting refunds and cancellations, with strictly separated B2C Orders vs B2B Won Deals.', pl: 'Atrybucja First-touch / Last-touch / Linear z odjęciem zwrotów i anulacji oraz rozdziałem B2C Orders i B2B Won Deals.' }
    },
    {
      src: '../screenshots/v0.6.0/10-crm-person-service-guard-badge.png',
      title: { en: 'CRM Company Card — Marketing Tab & ABM Buying Group', pl: 'Karta Firmy w CRM — Zakładka Marketing i ABM Buying Group' },
      caption: { en: 'Native Marketing tab injected directly into Open Mercato CRM showing engagement score, consent, open deal guard, and buying-group roles.', pl: 'Natywna zakładka Marketing na karcie Firmy w CRM: scoring, zgody, status otwartego deala oraz role grupy zakupowej ABM.' }
    },
    {
      src: '../screenshots/v0.6.0/04-email-studio-conditional-visibility.png',
      title: { en: 'Back-in-Stock & Price-Drop Demand Watches', pl: 'Obserwacje Back-in-Stock i Price-Drop' },
      caption: { en: 'Event-driven WMS restock alerts with batch throttle and catalog price-drop triggers.', pl: 'Zdarzeniowe alerty powrotu towaru na magazyn WMS z batch throttle i wyzwalacze obniżki cen.' }
    },
    {
      src: '../screenshots/v0.6.0/07-customer-portal-in-app-message.png',
      title: { en: 'Broadcast A/B Results by True Net Paid Revenue', pl: 'Wyniki A/B Broadcastu wg True Net Paid Revenue' },
      caption: { en: 'Compare open rate, CTR, True Net Paid Revenue, and RPR per variant with minimum sample guardrails.', pl: 'Porównanie Open Rate, CTR, True Net Paid Revenue i RPR per wariant z progiem minimalnej próby.' }
    },
    {
      src: '../screenshots/v0.6.0/08-customer-portal-preference-snooze.png',
      title: { en: 'CRM Person Card — Sales-Reply Auto-Pause', pl: 'Karta Osoby w CRM — Sales-Reply Auto-Pause' },
      caption: { en: 'Automatically pauses marketing journeys when a customer replies to sales, with inline resume controls.', pl: 'Automatyczne wstrzymanie ścieżki marketingowej po odpowiedzi klienta do handlowca z opcją ręcznego wznowienia.' }
    },
    {
      src: '../screenshots/v0.6.0/08-customer-portal-preference-snooze.png',
      title: { en: 'RFM Distribution & Visual Segment Builder', pl: 'Rozkład RFM i wizualny kreator segmentów' },
      caption: { en: 'Live RFM cohorts (VIP, Loyal, Needs Attention, At-Risk, Hibernating) with instant audience preview.', pl: 'Kohorty RFM na żywo (VIP, Loyal, Needs Attention, At-Risk, Hibernating) z natychmiastowym podglądem liczebności.' }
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
