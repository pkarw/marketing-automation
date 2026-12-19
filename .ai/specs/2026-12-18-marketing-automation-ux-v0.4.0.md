# Specyfikacja UX `v0.4.0` — „Growth, Deep CRM & Omnichannel” (`pkarw/marketing-automation`)

**Autor:** UX Designer · **Dla:** Product Owner, Software Engineer, QA Engineer · **Data:** 18.12.2026 (CET / UTC+1)  
**Punkt wyjścia:** `main` po merge PR #6 (`95c9986`, `v0.3.0` „Marketer-Ready Studio”) · **Tryb:** read-only na repozytoriach (zero zmian w kodzie; wszystkie funkcje powstają wyłącznie w `pkarw/marketing-automation`, **bez modyfikacji core Open Mercato**).  
**Źródła zweryfikowane w kodzie:**
- `pkarw/marketing-automation` (stan po PR #6: `MarketingSubNav.tsx`, `acl.ts`, `data/entities.ts`, `steps/`, `ai-tools/authoring-pack.ts`, `ai-tools/studio-pack.ts`, `api/`),
- `@open-mercato/core` `0.11.1-develop` (`customers/extension-points.ts`, `customers/events.ts`, `customers/commands/*.ts`, `customers/data/validators.ts`, `sales/widgets/injection-table.ts`),
- `@open-mercato/ui` (`src/primitives/*.tsx`),
- `/workspace/moat-and-crm-integration-brief.md` (strategiczny brief fosy i integracji CRM),
- `/workspace/marketing-automation-ux-spec-v0.3.0.md` oraz `/workspace/v0.3.0-ux-quality-audit.md`.

---

## 0. Podsumowanie strategiczne, IA i mapa nawigacji `v0.4.0`

### 0.1. Kierunek strategiczny — nasza fosa (Moat)
W `v0.4.0` budujemy przewagę, której SaaS-y typu Klaviyo, Brevo czy Customer.io nie mogą skopiować bez płatnych konektorów i opóźnień synchronizacji: **Zero-ETL, żywy kontekst CRM Open Mercato w tej samej bazie** (Osoby, Firmy, Deale, Etapy, Zadania, Aktywności) połączony z kompletnym stosem akwizycji i dostarczalności (Forms Studio + DOI, Listy Statyczne + CSV, Deliverability Health, Webhook i SMS).

**Priorytetyzacja wdrożenia (zgodna z briefem fosy i decyzją PO):**
- **Filar 1 (P0 — fosa CRM):** zakładka „Marketing” na kartach CRM (Osoba / Firma / Deal), Smart Guard aktywnego Deala (domyślnie OFF), 3 kroki Journey dla handlowców (`create_deal`, `create_task`, `add_note`), triggery dealowe + 2 nowe szablony startowe (`Closed-Lost win-back`, `Closed-Won onboarding`), warunki dealowe w `AudienceBuilder`.
- **Filar 2 (P1 — akwizycja):** Forms Studio (inline / hostowana strona `/lp/[slug]` / popup & slide-in) + pełny Double Opt-In (DOI).
- **Filar 3 (P1 — odbiorcy):** Listy statyczne i 4-krokowy wizualny import CSV z jawną obsługą `consent.email`.
- **Filar 4 (P1/P2 — dostarczalność i omnichannel):** Panel Deliverability Health (Resend / Postmark / SES + lista supresji + rekomendacje), krok `HTTP / Webhook` (wizualny kreator pól bez surowego JSON-a) oraz pierwszy krok `SMS` (licznik GSM-7/UCS-2 + podgląd telefonu).

### 0.2. Twarde ograniczenia wydania `v0.4.0`
1. **Dokładnie 6 pozycji w sidebarze** (`pageGroup: 'Marketing'`) — bez żadnych nowych pozycji top-level:
   1. **Przegląd** (`/backend/marketing/setup`) — dochodzi skrócona karta „Zdrowie dostarczalności”.
   2. **Kampanie** (`/backend/marketing/campaigns`) — bez zmian w sidebarze; dochodzą 2 szablony CRM (`Closed-Lost win-back`, `Closed-Won onboarding`), nowe kroki/triggery w Canvas 2.0 i przełącznik Smart Guard.
   3. **Odbiorcy** (`/backend/marketing/segments`, `AUDIENCE_TABS`) — dochodzi zakładka **`Listy statyczne`** (`/backend/marketing/lists`).
   4. **Treści** (`/backend/marketing/content-blocks`, `CONTENT_TABS`) — bez zmian zakładek; Email Studio obsługuje szablony maili potwierdzających DOI.
   5. **Pozyskiwanie i programy** (`/backend/marketing/forms`, `ACQUISITION_TABS`) — zakładka **`Formularze`** zastępuje/rozwija dotychczasowy ekran `signup-form` (stary URL `/backend/marketing/signup-form` zachowuje przekierowanie / dostępność dla wstecznej kompatybilności).
   6. **Ustawienia** (`/backend/marketing/settings`, `SETTINGS_TABS`) — w `Ogólne` dochodzi sekcja **Smart Guard (CRM)**; dochodzą zakładki **`Dostarczalność`** (`/backend/marketing/deliverability`) oraz **`Kanały (SMS)`** (`/backend/marketing/channels`).
2. **Wszystkie nowe trasy szczegółowe mają `navHidden: true`** w `page.meta.ts` oraz kompletny `breadcrumb`.
3. **Pełne wsparcie 5 języków:** `src/modules/marketing_automation/i18n/{en,pl,de,es,ko}.json` — 100% tekstów przez `useT()`, zero hardcoded etykiet w JSX, wszystkie komunikaty walidacji, statusów i tooltipów mają klucze i18n.
4. **100% prymitywów `@open-mercato/ui`** — zero developerskich formularzy, surowych hexów, wolnego tekstu na nazwy zdarzeń/pól ani domyślnego surowego JSON-a.
5. **Pełny parytet MCP przez framework AI Open Mercato** (`@open-mercato/ai-assistant`, `CommandBus`, `ai-tools/`) — bez własnego serwera MCP ani customowych stron tokenów; twarda zasada **„AI/MCP tworzy szkic lub podgląd, człowiek publikuje / zatwierdza masowe operacje”**.

### 0.3. Mapa tras URL, zakładek `MarketingSubNav` i uprawnień ACL

| Sekcja sidebara | Zakładki (`MarketingSubNav`) | Nowe / zmienione trasy URL | `navHidden` | Wymagany ACL |
|---|---|---|---|---|
| **Przegląd** | — | `/backend/marketing/setup` (karta Deliverability) | `false` | `campaigns.view` |
| **Kampanie** | `Automatyzacje \| Wysyłki` | istniejące `/campaigns/[id]`, `/broadcasts/[id]` | `true` (detale) | `campaigns.view` / `manage` / `publish` |
| **Odbiorcy** | `Segmenty dynamiczne` · **`Listy statyczne`** · `Scoring i progi` · `Zgody i supresja` | `/backend/marketing/lists` (NEW), `/backend/marketing/lists/[id]` (NEW) | `true` | `campaigns.view` / `manage` (+ `consent.manage` dla importu zgód) |
| **Treści** | `Bloki treści` · `Szablony maili` · `Brand Kit` | bez nowych tras (szablon DOI w Email Studio) | `true` | `campaigns.view` / `manage` |
| **Pozyskiwanie i programy** | **`Formularze`** · `Webhooki przychodzące` · `Polecenia` · `Alerty cenowe` · `Routing leadów` | `/backend/marketing/forms` (NEW), `/backend/marketing/forms/[id]` (NEW), publiczne `/[orgSlug]/lp/[slug]` + alias `/lp/[slug]` (NEW) | `true` | `campaigns.view` / `manage` / `publish` |
| **Ustawienia** | `Ogólne` · **`Dostarczalność`** · **`Kanały (SMS)`** · `Diagnostyka` | `/backend/marketing/deliverability` (NEW), `/backend/marketing/channels` (NEW) | `true` | `campaigns.view` / `manage` (+ `consent.manage` dla edycji supresji) |
| **CRM (wstrzyknięte)** | Zakładka **`Marketing`** na kartach Osoby, Firmy i Deala | `widgets/injection-table.ts` → `detail:customers.{person,company,deal}:tabs` | n/d | `runs.view` + `customers.people.view` (akcje: `campaigns.manage` / `consent.manage`) |

> **Uprawnienia ACL (bez łamania istniejących 6 flag w `acl.ts`):**  
> Wszystkie funkcje `v0.4.0` mieszczą się w istniejących 6 flagach (`campaigns.view`, `campaigns.manage`, `campaigns.publish`, `test_dispatch`, `consent.manage`, `runs.view`). Publikacja formularza wymaga `campaigns.publish`, import CSV z nadawaniem zgody wymaga `campaigns.manage` **oraz** `consent.manage`, a usuwanie z listy supresji wymaga `consent.manage`.

### 0.4. Mapa reużywanych prymitywów `@open-mercato/ui` (zweryfikowane w `node_modules/@open-mercato/ui/src/primitives/`)

| Zastosowanie w `v0.4.0` | Prymityw `@open-mercato/ui` | Komponenty modułu z `v0.3.0` |
|---|---|---|
| Wybór trybu / priorytetu / metody HTTP / kodowania | `segmented-control` | — |
| Kreator importu CSV (4 kroki) | `step-indicator` | wzorzec kreatora Broadcasts |
| Upload pliku CSV / tła formularza | `file-upload`, `file-upload-card`, `image-upload` | `upload-attachment.ts` |
| Przełączniki Smart Guard, DOI, link tracking, Quiet Hours | `switch-field`, `switch` | — |
| Kolory w Forms Studio (spójne z Brand Kit) | `color-picker` | `ColorPickerField`, `useBrandKit()` |
| Czasy względne (termin zadania, opóźnienie popupu, karencja) | `counter-input`, `select`, `time-picker` | `DurationInput` |
| Oś czasu interakcji w widżecie CRM | `activity-feed`, `status-badge`, `badge`, `tooltip` | — |
| Pasek Engagement Score i progres importu CSV | `progress`, `rating-bar` | — |
| Kwoty (wartość Deala, próg wartości w triggerze) | `amount-input` | — |
| Tabele (Listy statyczne, Supresja, Formularze, Podgląd CSV) | `table`, `filter-toolbar`, `search-input`, `pagination` | — |
| Modale i panele boczne (Dodaj do ścieżki, Wstrzymaj marketing, Import CSV) | `dialog`, `drawer`, `sheet`, `popover` | — |
| Stany ładowania, błędów i puste | `DataLoader`, `skeleton`, `empty-state`, `ErrorNotice`, `Notice`, `banner`, `alert` | — |
| Tagi, powody przegranej, zmienne w polach | `tag-input`, `tag`, `dropdown`, `command-menu` | `VariablePicker` (pills) |

---

## 1. Filar 1: Głęboka integracja z CRM (P0 — fosa Open Mercato)

### 1.1. Widżet „Marketing Engagement & Timeline” na kartach CRM (C.1)

#### 1.1.1. Zweryfikowane miejsca wstrzykiwania (zero zmian w core)
Rejestracja w nowym pliku `src/modules/marketing_automation/widgets/injection-table.ts` (wzorzec zweryfikowany w `sales/widgets/injection-table.ts` i `workflows/widgets/injection-table.ts`):

| Karta CRM | Główny spot wstrzykiwania (obowiązkowy) | Opcjonalny spot statusu (badge) | Kontekst hosta (`customers.detail.v1`) |
|---|---|---|---|
| **Osoba** (`people-v2/[id]`) | `detail:customers.person:tabs` (`kind: 'tab'`, `priority: 20`) | `detail:customers.person:status-badges` | `{ resourceKind: 'customers.person', resourceId: personId, personId }` |
| **Firma** (`companies-v2/[id]`) | `detail:customers.company:tabs` (`kind: 'tab'`, `priority: 20`) | `detail:customers.company:status-badges` | `{ resourceKind: 'customers.company', resourceId: companyId, companyId }` |
| **Deal** (`deals/[id]`) | `detail:customers.deal:tabs` (`kind: 'tab'`, `priority: 20`) | `detail:customers.deal:status-badges` | `{ resourceKind: 'customers.deal', resourceId: dealId, dealId, data }` |

> **[SE: weryfikacja]** Potwierdzić na docelowej wersji core obsługę `kind: 'tab'` z `groupLabel: 'marketing_automation.crmWidget.tabLabel'` oraz kształt `context.resourceKind` / `context.resourceId` w `useCustomerInjectedTabs` (precedens w `workflows/widgets/injection/pending-work`). Dla legacy tras `people/[id]` i `companies/[id]` wyświetlamy kompaktowy link do pełnego profilu marketingowego, jeśli host nie obsługuje `kind: 'tab'`.

#### 1.1.2. Układ wizualny zakładki „Marketing” — widok Osoby (ASCII wireframe)

```text
+----------------------------------------------------------------------------------+
| [Tab: Marketing]                                                                 |
+----------------------------------------------------------------------------------+
|  +-- Karta kondycji ---------------------------------------------------------+   |
|  |  Engagement Score: 78 / 100   [████████████████░░░░]  Poziom: Gold  (i)   |   |
|  |  Zgody: [● Email: Zapisany]  [○ SMS: Brak decyzji]  [🛡 Aktywny deal: ON] |   |
|  |                                                                           |   |
|  |  [ + Dodaj do kampanii / listy ]   [ ⏸ Wstrzymaj marketing ]   [ Profil ↗]|   |
|  +---------------------------------------------------------------------------+   |
|                                                                                  |
|  +-- Aktywne ścieżki (2) -------------------+  +-- Ostatnie interakcje ------+   |
|  |  • Onboarding B2B                        |  |  Filtr: [Wszystkie v]       |   |
|  |    Krok 3/5: Czeka na zdarzenie (2d)     |  |  ● Dziś 14:22 Kliknięcie    |   |
|  |    [Wstrzymaj] [Wypisz]                  |  |    „Cennik Enterprise 2026” |   |
|  |                                          |  |    [Podgląd maila]          |   |
|  |  • Newsletter Produktowy                 |  |  ● Wczoraj 09:10 Otwarcie   |   |
|  |    Wstrzymana przez Smart Guard (Deal)   |  |    „Case study: Acme Corp”  |   |
|  |    [Zobacz powód]                        |  |  ● 12 gru Formularz         |   |
|  +------------------------------------------+  |    „Pobierz kalkulator ROI” |   |
|                                                |  ● 10 gru Wysłano (Email)   |   |
|                                                |    [Załaduj starsze (24)]   |   |
|                                                +-----------------------------+   |
+----------------------------------------------------------------------------------+
```

#### 1.1.3. Sekcje widżetu i zachowanie interaktywne
1. **Karta kondycji (górny pas):**
   - **Pasek Engagement Score (0–100):** prymityw `progress` z kolorem semantycznym wg progu (`status-neutral` 0–29, `status-warning` 30–69, `status-success` 70–100) + `badge` poziomu lojalności (np. Bronze/Silver/Gold z istniejących `score-rules`). Ikona `(i)` (`tooltip`) pokazuje rozbicie ostatnich czynników punktacji (np. „+25 kliknięcie cennika, +15 formularz, +38 aktywność 30d”).
   - **Status zgód (model 3-stanowy):** osobne `status-badge` dla `consent.email` i `consent.sms`:
     - `Zapisany` (zielony, data + źródło w tooltipie),
     - `Wypisany` (czerwony, data + powód w tooltipie),
     - `Brak zapisanej decyzji` (neutralny, z informacją czy polityka tenanta blokuje wysyłki).
     - Jeśli kontakt oczekuje na potwierdzenie DOI: badge `Oczekuje na DOI` (amber) z akcją „Wyślij link DOI ponownie”.
   - **Status Smart Guard / Pauzy:** jeśli aktywny deal wstrzymuje marketing lub handlowiec ręcznie wstrzymał marketing — wyraźny `banner`/`status-badge` z datą/powodem i przyciskiem „Wznów” (dla ręcznej pauzy).
   - **Szybkie akcje (prawa strona karty):**
     - **`Dodaj do kampanii / listy`** (wymaga `marketing_automation.campaigns.manage`): otwiera `dialog` z zakładkami `Ścieżka (Journey)` | `Lista statyczna`, wyszukiwarką (`search-input`) opublikowanych ścieżek lub list statycznych, ostrzeżeniem gdy kontakt ma `consent.email = unsubscribed` (twarda blokada dopisania do ścieżki marketingowej bez zgody, z linkiem do rejestru zgód) oraz potwierdzeniem z komunikatem toast.
     - **`Wstrzymaj marketing`** (wymaga `marketing_automation.consent.manage`): otwiera `popover`/`dialog` z 3 opcjami (`radio-field`):
       1. *Wstrzymaj na czas otwartego deala* (automatyczne wznowienie po zamknięciu deala),
       2. *Ręczna pauza na określony czas* (7 / 14 / 30 dni lub bezterminowo + opcjonalne pole powodu np. „Trudna reklamacja” — zapis w `marketing_contact_preferences`),
       3. *Wypisz trwale (Opt-out)* — z jawnym ostrzeżeniem RODO, zapisuje `MarketingConsent = unsubscribed` w audit logu.
       - Gdy marketing jest już wstrzymany, przycisk zmienia się w **`Wznów marketing`** (z potwierdzeniem).
     - Link **`Pełny profil ↗`** do istniejącego `/backend/marketing/customers/[id]`.
2. **Aktywne ścieżki (lewa kolumna):**
   - Lista aktywnych i wstrzymanych przebiegów (`MarketingCampaignRun`): nazwa kampanii, numer i nazwa bieżącego kroku, czas pozostały do kolejnego kroku, status (Aktywna / Wstrzymana przez Smart Guard / Czeka na zdarzenie).
   - Akcje per przebieg: `Wypisz ze ścieżki` (z potwierdzeniem), `Zobacz przebieg` (link do `/backend/marketing/campaigns/[id]/runs`), `Dlaczego wstrzymana?` (link do `/explain`).
3. **Oś czasu ostatnich interakcji (prawa kolumna, prymityw `activity-feed`):**
   - Filtr typu zdarzeń (`compact-select`): Wszystkie / Wysłania / Otwarcia i kliknięcia / Formularze / Zgody i dostarczalność (bounce, complaint, opt-out).
   - Każda pozycja zawiera ikonę typu, czas relatywny + dokładny w tooltipie (w strefie użytkownika), nazwę kampanii/formularza, kliknięty URL (skrócony z tooltipem) oraz link **`Podgląd wiadomości`** (otwiera `drawer` z wyrenderowanym mailem w sandboxie `iframe`, read-only).

#### 1.1.4. Różnice między widokiem Osoby, Firmy i Deala

| Aspekt | Karta **Osoby** | Karta **Firmy** | Karta **Deala** |
|---|---|---|---|
| **Górna karta kondycji** | Wynik, poziom, zgody i pauza danej Osoby | **Agregat konta:** średni/maksymalny wynik, liczba osób w firmie (Zapisani / Wypisani / Brak decyzji), aktywne ścieżki w firmie | **Kontekst negocjacji:** baner statusu **Smart Guard** dla tego Deala („Marketing promocyjny wstrzymany dla 3 powiązanych osób”) + wynik głównej osoby deala |
| **Selektor osoby** | Brak (jedna osoba) | Lista/filtr osób firmy (`select` + tabela kontaktów: Imię, Rola, Score, Zgoda, Ostatnia aktywność, szybkie akcje) | Przełącznik (`segmented-control` / lista pills): **Główna osoba (★)** oraz pozostałe osoby powiązane z Dealem (`customer_deal_people`) |
| **Oś czasu** | Zdarzenia tej Osoby | Połączona oś czasu wszystkich osób z Firmy (z awatarem/imieniem osoby przy każdym wpisie) + filtr po osobie | Połączona oś czasu osób powiązanych z Dealem (z wyróżnieniem interakcji z ostatnich 14 dni, np. kliknięcia w cennik/ofertę) |
| **Spot status-badge** | `Marketing wstrzymany` (gdy pauza) | `X gorących kontaktów` (opcjonalnie) | `🛡 Smart Guard aktywny` (gdy Deal otwarty i Guard włączony) |

#### 1.1.5. Stany brzegowe widżetu CRM
- **Ładowanie:** `skeleton` odpowiadający układowi karty kondycji + 2 kolumn (bez migotania układu).
- **Stan pusty (brak aktywności marketingowej):** `empty-state` „Ten kontakt nie uczestniczył jeszcze w żadnej kampanii marketingowej” z wyświetleniem aktualnego statusu zgody i CTA `Dodaj do ścieżki lub listy`. Dla Deala bez powiązanej osoby: `Notice` (info) „Powiąż główną osobę z tym dealem, aby zobaczyć jej aktywność marketingową i uruchamiać automatyzacje CRM”.
- **Błąd API:** `ErrorNotice` z przyciskiem `Spróbuj ponownie` (nigdy nie udaje stanu pustego!).
- **Brak uprawnień:** jeśli użytkownik nie ma `marketing_automation.runs.view`, zakładka „Marketing” jest ukryta (bez wycieku danych). Jeśli ma `runs.view`, ale nie ma `campaigns.manage` / `consent.manage`, widzi dane w trybie read-only, a przyciski akcji są ukryte.

---

### 1.2. Nowe kroki Journey dla handlowców (C.3)

Wszystkie 3 kroki są rejestrowane przez `registerMarketingSteps` z `paramsSchema` i `uiFields`, mają własne ikony w palecie kroków Canvas 2.0 (nowa grupa palety: **`CRM i Sprzedaż`**) oraz **idempotencję per `(runId, stepId)`** (ponowne wykonanie joba nie duplikuje deala/zadania/notatki). Zapis odbywa się wyłącznie przez oficjalne komendy `CommandBus` modułu `customers`.

#### Krok 1: `Utwórz Deal w CRM` (`create_deal`)
- **Komenda core:** `customers.deals.create` (zweryfikowana w `customers/data/validators.ts` → `dealCreateSchema`).
- **Karta węzła na Canvas 2.0:** nagłówek „Utwórz Deal w CRM”, podtytuł: `{Pipeline} → {Etap}`, badge wartości jeśli ustawiona, ikona `Briefcase`.
- **Pola inspektora (100% prymitywy UI, zero surowego JSON):**
  1. **Nazwa Deala** (`input` + `VariablePicker` pills, wymagane): np. `Upgrade Enterprise — {{customer.companyName | default: customer.firstName}}`.
  2. **Pipeline i etap początkowy** (2 zależne `select` ładowane na żywo z `customers` pipelines/stages, wymagane).
  3. **Wartość Deala** (`segmented-control`: `Brak` | `Stała kwota` | `Ze zmiennej`):
     - dla *Stała kwota*: `amount-input` + `select` waluty (domyślnie waluta organizacji),
     - dla *Ze zmiennej*: wybór zmiennej z katalogu (np. `orders.lastOrderTotal`, `value.predictedLtv`) + waluta fallback.
  4. **Przypisanie właściciela** (`segmented-control` / `select`):
     - `Opiekun Osoby w CRM` (domyślne — z fallbackiem do wybranego użytkownika, jeśli osoba nie ma opiekuna),
     - `Konkretny użytkownik` (picker użytkowników Open Mercato),
     - `Lead routing (najmniej obciążony)` (reużywa logikę `assign_owner`).
  5. **Powiązania:** domyślnie wiąże `primaryPersonEntityId = subjectEntityId`, `personIds = [subjectEntityId]` oraz (toggle `switch-field`, domyślnie ON) `Powiąż również z Firmą Osoby` (`companyIds`).
  6. **Reguła deduplikacji** (`switch-field`, domyślnie **ON**): *„Nie twórz nowego Deala, jeśli Osoba lub jej Firma ma już otwarty Deal w tym pipeline”* — z wyborem zachowania: `Pomiń krok i idź dalej` (domyślne) lub `Zaktualizuj notatką istniejący Deal`.
  7. **Źródło (source):** domyślnie wypełniane automatycznie jako `marketing_automation:{campaignSlug}` (opcjonalnie edytowalne).

#### Krok 2: `Utwórz zadanie dla opiekuna` (`create_task`)
- **Komenda core:** `customers.todos.create` (`entityId`, `title`, `todoCustom.due_at`). **[SE: weryfikacja]** potwierdzić pole przypisania do konkretnego użytkownika w `customers/commands/todos.ts`.
- **Karta węzła na Canvas 2.0:** „Zadanie dla opiekuna”, podtytuł: skrócony tytuł + `Termin: +2 dni robocze`, ikona `CheckSquare`.
- **Pola inspektora:**
  1. **Tytuł zadania** (`input` + `VariablePicker`, wymagane): np. `Zadzwoń do {{customer.firstName}} — kliknął cennik`.
  2. **Opis / kontekst dla handlowca** (`textarea` + `VariablePicker`, opcjonalne): np. `Wynik: {{score.points}} pkt, ostatni mail: {{trigger.campaignName}}`.
  3. **Termin wykonania** (`DurationInput` z jednostkami: godziny / dni kalendarzowe / **dni robocze**, domyślnie `+1 dzień roboczy`).
  4. **Priorytet** (`segmented-control`: `Niski` | `Normalny` | `Wysoki`).
  5. **Przypisanie** (`select`): `Opiekun Osoby`, `Opiekun powiązanego Deala` (gdy ścieżka z triggera dealowego), `Konkretny użytkownik`.
  6. **Powiadomienie in-app** (`switch-field`, domyślnie ON): wyślij również powiadomienie do przypisanego handlowca z linkiem do karty Osoby/Deala.

#### Krok 3: `Dodaj notatkę / aktywność CRM` (`add_note`)
- **Komenda core:** `customers.activities.create` (lub `customers.comments.create` dla prostej notatki — **[SE: weryfikacja]** dopuszczalne wartości `activityType` w słowniku CRM i wybór kanonicznej komendy `activities` vs `interactions`).
- **Karta węzła na Canvas 2.0:** „Notatka / aktywność CRM”, podtytuł: typ aktywności + 1 linia treści, ikona `FileText`.
- **Pola inspektora:**
  1. **Typ wpisu** (`select` ze słownika aktywności CRM: np. `Notatka marketingowa`, `Sygnał zakupowy`, `Wysłano materiały`, `Kontakt telefoniczny do wykonania`).
  2. **Temat** (`input` + `VariablePicker`, opcjonalny dla notatki).
  3. **Treść** (`textarea` + `VariablePicker`, wymagane).
  4. **Gdzie wyświetlić** (`checkbox-field`): `Oś czasu Osoby` (zawsze ON), `Oś czasu powiązanej Firmy` (domyślnie ON), `Oś czasu aktywnego/wyzwalającego Deala` (domyślnie ON, jeśli istnieje `trigger.dealId` lub otwarty Deal).

---

### 1.3. Nowe wyzwalacze CRM, warunki odbiorców w `AudienceBuilder` i 2 szablony startowe (C.4 + C.5)

#### 1.3.1. Nowe wyzwalacze cyklu życia Deala (C.4)
W katalogu wyzwalaczy (`lib/trigger-catalog.ts`) w grupie **`CRM — Deale`** (obok istniejących `customers.deal.won` i `customers.deal.lost`) dodajemy:

| Wyzwalacz (etykieta PL) | Zdarzenie bazowe core | Kontekst udostępniany w `{{trigger.*}}` | Konfiguracja w inspektorze (100% pickery UI) |
|---|---|---|---|
| **Utworzono Deal** | `customers.deal.created` (istnieje) | `dealId`, `dealTitle`, `dealValue`, `currencyCode`, `dealStage`, `dealPipeline`, `dealOwner` | Pipeline (dowolny / konkretny), etap początkowy, min. wartość (`amount-input`), źródło |
| **Zmiana etapu Deala** | `customers.deal.updated` + odczyt `customer_deal_stage_transitions` *(bez zmian w core)* | jak wyżej + `fromStage`, `toStage` | Pipeline (wymagany), **Etap źródłowy** (`Dowolny` lub konkretny `select`) → **Etap docelowy** (konkretny `select`, wymagany), opcjonalne filtry: min. wartość, właściciel, tagi |
| **Deal wygrany** *(istnieje, rozszerzony filtr)* | `customers.deal.won` | jak wyżej + `outcome: 'won'` | Pipeline, min. wartość, typ deala |
| **Deal przegrany — Winback** *(istnieje, rozszerzony filtr)* | `customers.deal.lost` | jak wyżej + `outcome: 'lost'`, `lossReasonId`, `lossReasonLabel` | Pipeline, **Powód przegranej** (multi-select ze słownika `loss_reason` CRM, np. „Za drogo”, „Brak budżetu teraz”, „Zły moment”), min. wartość |

> **[SE: weryfikacja — kluczowe uwagi z briefu fosy]:**
> 1. Payload `customers.deal.created` i `customers.deal.updated` zawiera wyłącznie `id`, `organizationId`, `tenantId` — subskrybent musi doczytać aktualny rekord `customer_deals` oraz ostatni wpis z `customer_deal_stage_transitions`, aby rzetelnie odróżnić realną zmianę etapu od innej edycji deala.
> 2. Sprawdzić nazwę tabeli powiązań deal–osoba w `lib/external/tables.ts` i `lib/trigger-catalog.ts`: moduł deklaruje `customer_deal_person_links`, podczas gdy lokalny core `0.11.1-develop` używa `customer_deal_people` (i `customer_deal_companies`). Naprawić przed wdrożeniem triggerów i Smart Guard!
> 3. Podmiotem przebiegu pozostaje **główna osoba Deala** (`primaryPersonEntityId`); w inspektorze triggera wyświetlamy `Notice` (info): *„Ścieżka uruchamia się dla głównej osoby przypisanej do Deala. Deale bez osoby nie tworzą przebiegu.”*

#### 1.3.2. Dwa nowe szablony startowe Journey CRM w galerii szablonów
W galerii szablonów kampanii (sekcja „CRM & Sprzedaż B2B”) dodajemy 2 gotowe, klikalne szablony 1-klik:

1. **`Closed-Lost win-back` (Odzyskiwanie przegranych dealów):**
   - **Wyzwalacz:** `Deal przegrany` (`customers.deal.lost`, domyślny filtr: wyklucz powód „Nieodpowiedni profil / Spam”, edytowalny).
   - **Kryterium wyjścia:** utworzenie nowego Deala lub zamówienie. **Smart Guard:** ON.
   - **Graf domyślny:** `Czekaj 60 dni` → `If/Else: Brak otwartego Deala (deals.openCount == 0)` → `Wyślij email: Co się u nas zmieniło?` → `Czekaj na kliknięcie (7 dni)` → gałąź Tak: `Utwórz zadanie dla opiekuna („Klient z przegranego deala wrócił na stronę”)` + `Dodaj notatkę CRM`; gałąź Timeout: `Wyślij email: Case study + miękkie CTA`.
2. **`Closed-Won onboarding` (Powitanie i wdrożenie po wygranym dealu):**
   - **Wyzwalacz:** `Deal wygrany` (`customers.deal.won`).
   - **Smart Guard:** wyjątek *„Komunikacja obsługowa / onboardingowa”* (nie wstrzymuj nawet przy kolejnym dealu upsell).
   - **Graf domyślny:** `Wyślij email: Witamy na pokładzie (krok po kroku)` → `Utwórz zadanie dla opiekuna („Kick-off call w ciągu 3 dni roboczych”)` → `Czekaj 7 dni` → `Wyślij email: Najczęstsze pytania i zasoby startowe` → `Czekaj 21 dni` → `Ankieta NPS` (`nps_survey`) → `If/Else: wynik >= 9` → `Dodaj notatkę CRM („Kandydat na case study / upsell”)`.

#### 1.3.3. Warunki odbiorców oparte na dealach w `AudienceBuilder` (C.5)
W `AudienceEditor` (używanym w Segmentach, Broadcasts, kampaniach i węźle `if_else`) dodajemy nową kategorię pól **`CRM — Deale`** (opcjonalne klucze w `buildSubjectDocument`, zasada „brak danych = brak klucza”):

| Pole w `buildSubjectDocument` | Etykieta PL w `AudienceBuilder` | Typ i kontrolka wartości | Przykładowe operatory |
|---|---|---|---|
| `deals.openCount` | Liczba otwartych dealów | Liczba całkowita (`counter-input`) | równa się, większa niż, mniejsza niż (np. `= 0` „Bez otwartego deala”) |
| `deals.openValue` | Łączna wartość otwartych dealów | Kwota (`amount-input`) | większa niż, mniejsza niż, pomiędzy |
| `deals.lastOutcome` | Wynik ostatniego zamkniętego deala | Słownik (`select`: `Wygrany`, `Przegrany`, `Brak`) | jest, nie jest |
| `deals.daysSinceClosed` | Dni od zamknięcia ostatniego deala | Liczba dni (`counter-input`) | mniejsza niż, większa niż (np. `<= 90` „Przegrany w ostatnich 90 dniach”) |

---

### 1.4. Smart Guard: „Wstrzymaj podczas aktywnego Deala” (C.2)

#### 1.4.1. Zasada domyślna i hierarchia konfiguracji
- **Domyślnie WYŁĄCZONY (`false`) na poziomie organizacji** (zgodnie z decyzją z briefu fosy — zero niespodziewanych zmian dla istniejących instalacji po aktualizacji z `v0.3.0`).
- **3 poziomy kontroli:**
  1. **Globalnie w `Ustawienia → Ogólne → Ochrona negocjacji CRM (Smart Guard)`:**
     - Przełącznik główny (`switch-field`): *„Wstrzymuj wiadomości promocyjne, gdy Osoba ma otwarty Deal”* (domyślnie OFF).
     - Zakres sprawdzania (`checkbox-field`): *„Uwzględnij również otwarte Deale powiązanej Firmy”* (domyślnie ON, gdy Guard włączony).
     - Które pipeline'y / etapy chronić (`segmented-control`): `Wszystkie otwarte deale` (domyślne) | `Wybrane pipeline'y / etapy` (multi-select z CRM).
     - Domyślne zachowanie kroku (`radio-field`):
       - **`Wstrzymaj w kolejce do zamknięcia deala`** (domyślne — wzorowane na Quiet Hours, z limitem max dni np. `30 dni` i akcją po upływie limitu: *Pomiń wiadomość* lub *Wyślij mimo to*),
       - **`Pomiń wiadomość i przejdź do kolejnego kroku`**,
       - **`Zakończ ścieżkę dla tego kontaktu`**.
     - **Twardy wyjątek (nieedytowalny, pokazany jako `Notice`):** *„Maile transakcyjne i potwierdzenia Double Opt-In (DOI) NIGDY nie są wstrzymywane przez Smart Guard.”*
  2. **Per Journey (w drawerze „Ustawienia ścieżki / Wyjście i ochrona”):**
     - `segmented-control`: `Użyj ustawienia organizacji` | `Zawsze wstrzymuj (promocyjna)` | `Wyjątek: komunikacja obsługowa (nie wstrzymuj)`.
  3. **Per Broadcast (Krok 2 „Odbiorcy” + Krok 4 „Preflight Checklist”):**
     - Przełącznik `switch-field`: *„Pomiń odbiorców z aktywnym Dealem w CRM”* (dziedziczy z organizacji; dla Broadcastu jednorazowego domyślna akcja to pominięcie z licznikiem na żywo w `audience-estimate`: np. *„Wykluczono przez Smart Guard: 14 osób”*).
     - W Preflight Checkliście (krok 4) pojawia się dedykowany wiersz statusu: *„Ochrona aktywnych dealów (Smart Guard): Aktywna — 14 kontaktów z otwartym dealem zostanie pominiętych”*.

#### 1.4.2. Przejrzystość i wyjaśnialność
- **Widok „Dlaczego klient nie dostał kampanii?” (`/backend/marketing/campaigns/[id]/explain`):** nowy, jednoznaczny powód bramki `gates.ts`: *„Wstrzymano przez Smart Guard — kontakt (lub firma Acme Corp) ma otwarty Deal «Upgrade Q1» (etap: Negocjacje). Wznowienie po zamknięciu deala lub 15.01.2027.”* z linkiem bezpośrednim do karty Deala.
- **Wyniki Broadcastu i węzły Journey Canvas:** badge/metryka *„Wstrzymano (aktywny Deal): N”* obok metryk dostarczonych/pominiętych.

---

## 2. Filar 2: Forms Studio, hostowane `/lp/[slug]` i Double Opt-In (DOI)

### 2.1. Lista formularzy (`Pozyskiwanie i programy → Formularze`)
- **Trasa:** `/backend/marketing/forms` (pierwsza zakładka w `ACQUISITION_TABS`; `/backend/marketing/signup-form` przekierowuje tutaj lub oferuje baner migracji dla dotychczasowych hooków zapisu).
- **Nagłówek:** tytuł „Formularze i strony zapisu”, przycisk główny **`+ Nowy formularz`** (otwiera modal wyboru typu: `Inline embed` | `Hostowana strona (/lp)` | `Popup / Slide-in` + 3 gotowe szablony startowe: Newsletter, Lead Magnet / PDF, Zapytanie B2B).
- **Pasek KPI (4 karty `content-card`):** Wyświetlenia (30d) · Wysłania (30d) · Śr. konwersja (%) · Potwierdzenia DOI (%).
- **Tabela formularzy (`table` + `filter-toolbar`):**
  - Kolumny: Nazwa i typ (badge: Inline / Strona `/lp` / Popup) · Status (`Szkic` / `Opublikowany` / `Zarchiwizowany`) · DOI (`Włączony` / `Wyłączony`) · Wysłania · Konwersja % · Potwierdzone DOI % · Ostatnia edycja · Akcje (`Edytuj`, `Kod / Link`, `Duplikuj`, `Archiwizuj`).
- **Stan pusty:** `empty-state` z ilustracją, krótkim opisem korzyści (auto-zapis do CRM + DOI) i CTA `Stwórz pierwszy formularz`.

### 2.2. Forms Studio — edytor split-view (`/backend/marketing/forms/[id]`, `navHidden: true`)

```text
+------------------------------------------------------------------------------------+
| ← Formularze | [Newsletter B2B (Szkic)]   [Desktop | Mobile]  [Testuj] [Opublikuj] |
+--------------------+--------------------------------------+------------------------+
| PALETA PÓL (240px) |    LIVE PREVIEW (Brand Kit)          | INSPEKTOR (320px)      |
|                    |                                      | [Pola] [Wygląd]        |
| Pola CRM:          |  +--------------------------------+  | [Po wysłaniu] [DOI]    |
|  + Email (wymag.)  |  |  [Logo z Brand Kit]            |  | [Osadzanie / Reguły]   |
|  + Imię            |  |                                |  |                        |
|  + Nazwisko        |  |  Odbierz raport Q1 2026        |  | Zaznaczone pole:       |
|  + Telefon         |  |  Praktyczne benchmarki B2B.    |  |  Etykieta: [Email]     |
|  + Nazwa firmy     |  |                                |  |  Placeholder: [...]    |
|  + Stanowisko      |  |  Email służbowy *              |  |  Mapowanie CRM:        |
|                    |  |  [ jan@firma.pl              ] |  |  [Osoba → Email   v]   |
| Zgody i ukryte:    |  |                                |  |  [x] Wymagane          |
|  + Zgoda Email     |  |  Imię                          |  |  Walidacja:            |
|  + Zgoda SMS       |  |  [ Jan                       ] |  |  [Adres email     v]   |
|  + Ukryte pole UTM |  |                                |  |                        |
|                    |  |  [x] Zgadzam się na newsletter |  |                        |
| Bloki (dla /lp):   |  |      (Polityka prywatności)    |  |                        |
|  + Nagłówek / Hero |  |                                |  |                        |
|  + Tekst / Lista   |  |  [  Pobierz raport za darmo  ] |  |                        |
|  + Obraz           |  +--------------------------------+  |                        |
+--------------------+--------------------------------------+------------------------+
```

#### 2.2.1. Trzy tryby prezentacji (przełączane w zakładce `Wygląd` lub przy tworzeniu)
1. **`Inline embed`:** kompaktowy formularz osadzany w treści strony (karta lub bez obramowania, dziedziczy fonty/kolory z `useBrandKit()` z możliwością nadpisania przez `ColorPickerField`).
2. **`Hostowana strona (/lp/[slug])`:** pełna strona docelowa bez potrzeby CMS-a:
   - Konfiguracja sluga URL z walidacją unikalności na żywo (np. `/[orgSlug]/lp/raport-q1-2026` + opcjonalny alias `/lp/raport-q1-2026` dla instalacji jedno-organizacyjnych),
   - Układ (`segmented-control`): `Wyśrodkowana karta` | `Split (treść po lewej, formularz po prawej)`,
   - Sekcja **SEO & Open Graph**: tytuł strony (`<title>`), meta opis, obraz OG (`image-upload`), przełącznik `Indeksuj w wyszukiwarkach (noindex)`.
3. **`Popup / Slide-in`:**
   - Pozycja (`segmented-control`): `Modal centralny` | `Slide-in prawy dolny` | `Pasek górny`.
   - **Reguły wyświetlania** (bez kodu):
     - Wyzwalacz (`checkbox-field`): `Opóźnienie czasowe` (`counter-input` sekundy, np. 8s), `Przewinięcie strony` (`slider` % scrolla, np. 50%), `Exit intent (ruch myszy do wyjścia)` (tylko desktop).
     - **Cooldown:** *„Nie pokazuj ponownie tej samej osobie przez N dni”* (`counter-input`, domyślnie 14 dni, cookie/localStorage).
     - **Ograniczenie ścieżek URL:** `Wszystkie strony` | `Tylko pasujące ścieżki` (np. `/blog/*`, `/cennik`) | `Wyklucz ścieżki` (np. `/checkout/*`).

#### 2.2.2. Pola, mapowanie 1:1 do CRM i UTM
- Każde pole w formularzu ma jawny dropdown **`Mapowanie CRM`** (1:1 do pól `customers.people.create` / `update` oraz opcjonalnie `customers.companies.create`): Email, Imię, Nazwisko, Telefon, Firma, Stanowisko, Tagi, Custom Fields CRM (jeśli istnieją).
- **Pola zgód:** osobne checkboxy dla `consent.email` i `consent.sms` z edytowalną treścią klauzuli, linkiem do Polityki prywatności (z `Brand Kit` / `Ustawienia`) oraz wyraźnym oznaczeniem, które zgody są wymagane, a które opcjonalne.
- **Ukryte pola UTM:** automatyczne przechwytywanie `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term` oraz `referrer` (przełącznik ON domyślnie; zapisywane w źródle leada / kontekście triggera).
- Drag & drop zmiany kolejności pól na canvasie + klonowanie/usuwanie na hover (spójnie z Email Studio `v0.3.0`).

#### 2.2.3. Reguły po wysłaniu (zakładka `Po wysłaniu`)
1. **Auto-upsert Osoby w CRM** (zawsze aktywne, przejrzyste reguły):
   - Deduplikacja po `email` (przez `marketing_email_index` / `findPeopleByAddresses`), a jeśli brak emaila — po telefonie.
   - Gdy osoba już istnieje: `Aktualizuj tylko puste pola` (domyślne) lub `Nadpisz przesłane pola`.
   - Gdy podano nazwę firmy: `Powiąż z istniejącą firmą lub utwórz nową` (`switch-field`).
2. **Dopisanie do Listy Statycznej:** multi-select istniejących list statycznych + szybkie `+ Nowa lista`.
3. **Opcjonalne tagi CRM:** `tag-input`.
4. **Start Journey:** wybór opublikowanej ścieżki lub informacja, że formularz emituje zdarzenie `marketing_automation.form.submitted` (i `marketing_automation.form.doi_confirmed` po potwierdzeniu DOI).
5. **Akcja ekranowa:** `segmented-control`: `Komunikat podziękowania` (edytowalny tytuł + opis; przy włączonym DOI automatyczny komunikat *„Sprawdź skrzynkę i kliknij link potwierdzający”*) | `Przekierowanie na URL` (`website-input`).

### 2.3. Pełny przepływ Double Opt-In (DOI) (zakładka `DOI`)
- **Przełącznik `Wymagaj potwierdzenia Double Opt-In (DOI)`:** domyślnie **ON**, gdy formularz zawiera pole zgody marketingowej email (przy wyłączeniu wyświetla dyskretny `Notice` o rekomendacji RODO i higieny listy).
- **Mail potwierdzający DOI:**
  - Wybór szablonu z Email Studio lub kliknięcie **`Edytuj mail potwierdzający`** (otwiera Email Studio dla szablonu tego formularza z pre-wypełnionym przyciskiem CTA `{{doi.confirmUrl}}`).
  - Walidacja publikacji: formularz z DOI ON **nie może zostać opublikowany**, jeśli szablon maila DOI nie zawiera zmiennej `{{doi.confirmUrl}}` (czytelny błąd w pasku walidacji).
- **Stan kontaktu przed kliknięciem (krytyczne dla dostarczalności):**
  - Kontakt zostaje zapisany w CRM i dopisany do listy ze statusem **`Oczekuje na potwierdzenie DOI`** (`pending_confirmation`), **NIGDY** jako `subscribed`.
  - Bramka wysyłek marketingowych (`gates.ts`) blokuje wszelkie Broadcasty i Journeys promocyjne do czasu kliknięcia linku DOI.
- **Strona po kliknięciu linku:**
  - Domyślna hostowana strona `/[orgSlug]/lp/[slug]/confirmed` (z logo z Brand Kit i edytowalnym komunikatem „Dziękujemy, Twój adres został potwierdzony!”) lub własny URL przekierowania.
- **Ważność linku i wygasły token:**
  - Czas ważności (`select`: 24h / **48h (domyślne)** / 7 dni).
  - Po kliknięciu wygasłego linku użytkownik widzi przyjazną stronę *„Ten link potwierdzający wygasł”* z jednym przyciskiem **`Wyślij nowy link potwierdzający`** (z rate-limitingiem np. max 3 wysyłki / 24h).

### 2.4. Publikacja, osadzanie i tryb testowy
- **Przycisk `Testuj formularz`** (dostępny także dla Szkicu): otwiera interaktywny modal, pozwala wypełnić i wysłać formularz testowy ze znacznikiem `isTest: true` (nie zaśmieca KPI wyświetleń/konwersji, pokazuje krok po kroku: co trafiło do CRM, jaki mail DOI zostałby wysłany).
- **Przycisk `Opublikuj`** (wymaga `marketing_automation.campaigns.publish`): waliduje wymagane pole email/tel, mapowania, zmienną `{{doi.confirmUrl}}` (dla DOI) oraz unikalność sluga.
- **Modal `Kod osadzania i link`:**
  - Dla `/lp/[slug]`: bezpośredni link z przyciskiem `Kopiuj link` i `Otwórz w nowej karcie`.
  - Dla `Inline` i `Popup`: gotowy snippet `<script async src="...">` (zalecany, auto-wysokość) oraz zakładka `<iframe>` dla Inline, z przyciskiem `Kopiuj kod` i krótką instrukcją 2-krokową.

---

## 3. Filar 3: Static Lists & CSV Import

### 3.1. Nawigacja i lista List Statycznych (`Odbiorcy → Listy statyczne`)
- W `MarketingSubNav.tsx` rozszerzamy `AUDIENCE_TABS`:
  1. `Segmenty dynamiczne` (`/backend/marketing/segments`)
  2. **`Listy statyczne`** (`/backend/marketing/lists`, NEW)
  3. `Scoring i progi` (`/backend/marketing/score-rules`)
  4. `Zgody i supresja` (`/backend/marketing/consents`)
- **Pełna integracja z ekosystemem:** każda Lista Statyczna jest od razu dostępna jako filtr w `AudienceBuilder` (`Lista statyczna zawiera / nie zawiera`), w kroku Odbiorcy w **Broadcasts** (włącz / wyklucz listę), w **Journeys** (warunek wejścia / `if_else`) oraz jako cel w **Forms Studio**.
- **Ekran listy (`/backend/marketing/lists`):**
  - Przyciski nagłówka: **`+ Nowa lista`** oraz **`Importuj CSV`**.
  - Tabela: Nazwa listy · Opis · Liczba kontaktów (z rozbiciem w tooltipie: Zapisani / Brak decyzji / Wypisani / Oczekują na DOI) · Źródło (Ręczna / Import CSV / Formularz) · Ostatnia aktualizacja · Akcje (`Otwórz`, `Importuj CSV`, `Eksportuj CSV`, `Usuń listę`).

### 3.2. Widok szczegółów Listy Statycznej (`/backend/marketing/lists/[id]`, `navHidden: true`)
- Nagłówek z nazwą listy, edycją inline (`inline-input`), 3 kartami mini-KPI: `Wszyscy członkowie` · `Można wysłać email (Zapisani)` · `Zablokowani (Wypisani / Supresja)`.
- Pasek akcji: **`Importuj CSV`**, **`+ Dodaj osoby z CRM`** (modal z wyszukiwarką osób CRM i multi-selectem), **`Eksportuj CSV`**, **`Utwórz wysyłkę do tej listy`** (skrót do Broadcasts z pre-wypełnioną listą).
- Tabela członków (`table` + `search-input` + filtr statusu zgody): Imię i nazwisko (link do karty Osoby CRM) · Email · Firma · Status `consent.email` (`status-badge`) · Data dodania · Źródło dodania · Akcja **`Usuń z listy`** (z jawnym potwierdzeniem: *„Usunięcie z listy nie usuwa osoby z CRM”*). Obsługa akcji masowych (zaznacz wiele → usuń z listy).

### 3.3. 4-krokowy kreator importu CSV (`dialog` / pełnoekranowy `sheet` z `step-indicator`)

```text
  (1) Plik CSV  ───  (2) Mapowanie kolumn  ───  (3) Zgody i duplikaty  ───  (4) Walidacja i import
```

#### Krok 1: Plik
- Prymityw `file-upload` (drag & drop `.csv`, limit domyślny 10 MB / 50 000 wierszy z czytelnym komunikatem i linkiem do pobrania przykładowego szablonu `.csv`).
- Automatyczne wykrywanie kodowania (UTF-8 / Windows-1250 dla polskich arkuszy Excela!) oraz separatora (`,` / `;` / `TAB`) z możliwością ręcznej zmiany w `compact-select`.
- Przełącznik `switch-field`: *„Pierwszy wiersz zawiera nagłówki kolumn”* (domyślnie ON).
- Szybki podgląd pierwszych 3 wierszy potwierdzający poprawne polskie znaki i podział kolumn.

#### Krok 2: Mapowanie kolumn
- Tabela mapowania (1 wiersz = 1 kolumna z pliku CSV):
  - Kolumna z pliku CSV (nazwa nagłówka + 2 przykładowe wartości z pliku),
  - Dropdown **`Pole w CRM`** (`select` z auto-dopasowaniem po popularnych nazwach PL/EN: `email`, `adres e-mail`, `imię`, `first_name`, `nazwisko`, `telefon`, `firma`, `stanowisko`, `tagi`, Custom Fields, lub **`Pomiń kolumnę`**),
  - Status walidacji kolumny (zielony check lub ostrzeżenie np. *„3 wiersze mają niepoprawny format email”*).
- Wymóg minimalny: co najmniej jedna kolumna zmapowana na `Email` (lub `Telefon`, jeśli import pod SMS).
- **Podgląd na żywo 5 pierwszych wierszy** pod tabelą mapowania z podświetleniem na czerwono komórek z błędami formatu i tooltipem przyczyny.

#### Krok 3: Zgody i duplikaty (krytyczne RODO / Deliverability)
- **Docelowa lista:** wybór istniejącej Listy Statycznej lub utworzenie nowej w locie.
- **Status zgody `consent.email` (wymagany jawny wybór — brak ukrytego domyślnego zaznaczenia!):**
  - Opcja A (`radio-field`): **`Brak zapisanej decyzji — tylko import do CRM i na listę`** (*Bezpieczne domyślnie: osoby trafią do CRM i na listę, ale nie otrzymają kampanii marketingowych dopóki nie wyrażą zgody*).
  - Opcja B (`radio-field`, wymaga `marketing_automation.consent.manage`): **`Zapisany — mam udokumentowaną zgodę marketingową tych osób`** → po wybraniu otwiera **obowiązkowe pole `Źródło i podstawa zgody`** (`input`, np. *„Targi SaaS Summit 2026 — formularz papierowy”*) oraz checkbox oświadczenia operatora (zapisywane w `MarketingConsentEvent` jako `source: 'import'`, `reason`).
  - Analogiczna opcjonalna sekcja dla `consent.sms`, jeśli zmapowano kolumnę `Telefon`.
- **Reguła dla istniejących kontaktów w CRM (`segmented-control`):**
  - `Aktualizuj tylko puste pola` (domyślne) | `Nadpisz zmapowane pola` | `Pomiń istniejących (dodaj tylko na listę)`.
- **Twarda blokada RODO (wyraźny `banner` w kolorze `status-warning`):**
  > *„Ochrona wypisanych: Import CSV NIGDY nie zmienia statusu «Wypisany» na «Zapisany». Kontakty, które wcześniej się wypisały lub znajdują się na liście supresji, zachowają blokadę wysyłek.”*

#### Krok 4: Walidacja i import
- **Podsumowanie przed uruchomieniem (4 karty licznikowe):**
  - `Nowe osoby do utworzenia` · `Istniejące osoby do aktualizacji` · `Pominięte (duplikaty / wypisani)` · `Wiersze z błędami (zostaną pominięte)`.
  - Jeśli są błędy: przycisk **`Pobierz raport błędów (.csv)`** (oryginalne wiersze + kolumna `error_reason`).
- Przycisk **`Rozpocznij import (N kontaktów)`** uruchamia zadanie w tle (`MarketingJobRun`):
  - Widoczny pasek postępu (`progress`) z liczbą przetworzonych wierszy; przycisk **`Zamknij i pracuj w tle`** (po zakończeniu przychodzi powiadomienie in-app).
- **Ekran podsumowania po zakończeniu:** finalne liczniki, link `Pobierz raport błędów` (jeśli były), główne CTA **`Otwórz listę statyczną`**.

---

## 4. Filar 4: Deliverability Health & Omnichannel

### 4.1. Panel Zdrowia dostarczalności (`Ustawienia → Dostarczalność` + karta w `Przegląd`)

#### 4.1.1. Skrócona karta na `Przegląd` (`/backend/marketing/setup`)
- Kompaktowa karta `content-card` „Zdrowie dostarczalności (30 dni)”:
  - Ogólny status (`status-badge`: `Zdrowa` / `Wymaga uwagi` / `Krytyczna`),
  - 3 wskaźniki: `Dostarczalność %`, `Hard Bounce %`, `Skargi spam %`,
  - Informacja o statusie webhooka dostawcy (np. `Resend: połączony · ostatnie zdarzenie 12 min temu` lub `Brak webhooka — skonfiguruj`) + link **`Otwórz panel dostarczalności →`**.

#### 4.1.2. Pełny ekran `/backend/marketing/deliverability` (`navHidden: true`, zakładka w `SETTINGS_TABS`)
Układ z 3 wewnętrznymi zakładkami (`tabs`): **`Przegląd i rekomendacje`** | **`Webhooki dostawców`** | **`Lista supresji`**.

1. **Przegląd i metryki (30 dni z wyborem okresu 7d / 30d / 90d):**
   - 5 kart KPI z jawnymi progami branżowymi (Gmail / Yahoo sender guidelines):
     - **Delivered %** (cel `>= 98%`),
     - **Hard Bounce %** (zielony `< 1%`, ostrzeżenie `1–2%`, krytyczny `> 2%`),
     - **Soft Bounce %** (informacyjny + trend),
     - **Spam Complaint %** (zielony `< 0.1%`, ostrzeżenie `0.1–0.3%`, **krytyczny `>= 0.3%`** — wyraźny alert!),
     - **Unsubscribe %** (cel `< 0.5%`).
   - Wykres trendu dziennego (Delivered vs Bounce vs Complaints).
   - **Kontekstowe karty rekomendacji** (generowane dynamicznie, każda z 1 przyciskiem akcji):
     - *Brak skonfigurowanego webhooka bounce/complaint* → CTA `Skonfiguruj webhook`,
     - *Wskaźnik skarg przekroczył 0.1%* → CTA `Przejrzyj ostatnie wysyłki`,
     - *Wysoki bounce na konkretnej domenie (np. @firma-xyz.pl)* → CTA `Filtruj supresję dla tej domeny`,
     - *Brak weryfikacji SPF / DKIM / DMARC dla domeny nadawcy* → checklista DNS z kopiowaniem wskazówek,
     - *Segment niezaangażowanych kontaktów (>180 dni bez otwarcia)* → CTA `Utwórz segment do wykluczenia`.

2. **Konfiguracja webhooków bounce / complaint (Resend, Postmark, Amazon SES):**
   - Wybór dostawcy kartami (`card-input`): **`Resend`** · **`Postmark`** · **`Amazon SES (SNS)`**.
   - Dla wybranego dostawcy czytelny panel 3 kroków:
     1. **Adres URL webhooka** (read-only `input` + przycisk `Kopiuj`, np. `https://{host}/api/marketing_automation/webhooks/deliverability/{provider}/{tenantToken}`),
     2. **Sekret weryfikacji podpisu** (`password-input` — np. Resend Svix signing secret, Postmark Token, SES SNS topic ARN / weryfikacja podpisu),
     3. **Weryfikacja:** przycisk **`Sprawdź połączenie / Wyślij zdarzenie testowe`** + wskaźnik statusu (`Aktywny — ostatnie zdarzenie: 14:15 CET`, `Oczekuje na pierwsze zdarzenie`, `Błąd podpisu`).
   - Automatyczne akcje po odebraniu webhooka (czytelna tabela zasad):
     - `Hard bounce` → natychmiastowy wpis na Listę supresji + blokada przyszłych wysyłek + wpis na osi czasu kontaktu,
     - `Spam complaint` → natychmiastowy wpis na Listę supresji + zapis `consent.email = unsubscribed` (`reason: 'spam_complaint'`),
     - `Soft bounce` → licznik (np. 3 soft bounce'y w ciągu 14 dni → eskalacja do supresji).

3. **Lista supresji:**
   - Pasek filtrów (`filter-toolbar`): `search-input` (po emailu lub domenie), filtr powodu (`Hard bounce` | `Spam complaint` | `Wypisany` | `Ręczna blokada`), przycisk **`+ Dodaj adres do supresji`** oraz **`Importuj listę supresji (.csv)`** (łączy się z istniejącym `POST /api/marketing_automation/consent/import`).
   - Tabela: Adres email · Powód (`status-badge`) · Dostawca / kod SMTP (np. `550 5.1.1 User unknown`) · Data zdarzenia · Powiązana kampania · Akcje (`Szczegóły`, `Usuń z supresji`).
   - **Bezpieczne usuwanie z supresji** (wymaga `marketing_automation.consent.manage`):
     - Modal ostrzegawczy: dla `Hard bounce` wymaga podania powodu (np. „Klient naprawił skrzynkę”) i zapisuje wpis w audit logu.
     - Dla `Spam complaint` i `Wypisany` — wyraźne ostrzeżenie RODO/deliverability (usunięcie z supresji technicznej nie przywraca automatycznie zgody marketingowej!).

---

### 4.2. Krok Journey `HTTP / Webhook` (`http_webhook`)

Cel UX: **marketer lub revops konfiguruje integrację (Slack, Make, n8n, ERP, własne API) bez ręcznego pisania surowego JSON-a w domyślnym przepływie**, a power-user ma opcjonalny tryb zaawansowany z walidacją.

- **Karta węzła na Canvas 2.0:** nagłówek „HTTP / Webhook”, podtytuł: badge metody (`POST`) + skrócony host/ścieżka (np. `hooks.zapier.com/…`), ikona `Webhook`.
- **Inspektor kroku (5 przejrzystych sekcji / zakładek `tabs`):**
  1. **Cel (zawsze na górze):**
     - Metoda HTTP (`segmented-control`: `POST` | `PUT` | `PATCH` | `GET`),
     - Adres URL (`input` + `VariablePicker` pills, walidacja `https://`).
  2. **Zakładka `Autoryzacja`:**
     - Typ (`select`): `Brak` | `Bearer Token` | `API Key (nagłówek)` | `Basic Auth`.
     - **Bezpieczeństwo sekretów:** wybór z zapisanych **Sekretów integracji** (zarządzanych w `Ustawienia → Ogólne → Sekrety webhooków`, zapisywanych szyfrowanie w `encryption.ts`) lub przycisk `+ Zapisz nowy sekret`. **Nigdy nie przechowujemy ani nie wyświetlamy gołego tokena w tekście jawnym definicji kroku!**
  3. **Zakładka `Nagłówki`:**
     - Wizualny edytor par klucz–wartość (`+ Dodaj nagłówek`, domyślny podgląd `Content-Type: application/json` jako read-only badge dla POST/PUT/PATCH).
  4. **Zakładka `Treść (Body)`** (ukryta dla `GET`):
     - Przełącznik trybu (`segmented-control`): **`Kreator pól (domyślny)`** | `Zaawansowany JSON`.
     - **Kreator pól:** tabela wierszy: `Nazwa pola (klucz)` · `Typ` (`Tekst` | `Liczba` | `Tak/Nie` | `Zmienna CRM`) · `Wartość` (z `VariablePicker` pills, np. `{{customer.email}}`, `{{trigger.dealValue}}`) · przycisk usuń. Przycisk `+ Dodaj pole`.
     - **Podgląd wyrenderowanego payloadu:** zwijany `accordion` pokazujący sformatowany JSON na danych przykładowego kontaktu (read-only, zero szans na błąd składni!).
     - **Zaawansowany JSON:** edytor z walidacją składni JSON na żywo i `VariablePicker`.
  5. **Zakładka `Niezawodność i test`:**
     - Timeout (`counter-input`, domyślnie `10 s`, zakres 2–30 s),
     - Ponowienia przy błędzie 5xx/timeout (`counter-input`, domyślnie `3 próby` z exponential backoff),
     - Zachowanie po wyczerpaniu prób (`radio-field`): `Kontynuuj ścieżkę` | `Wstrzymaj przebieg (do sprawdzenia)` | `Zakończ ścieżkę`.
     - **Zapis odpowiedzi (opcjonalnie):** mapowanie pola z odpowiedzi JSON (np. `data.ticketId` → zmienna ścieżki `webhook.ticketId`, dostępna w kolejnych krokach!).
     - **Przycisk `Wyślij testowy request`** (wymaga `test_dispatch`): pozwala wybrać przykładowy kontakt z CRM, wysyła request z nagłówkiem `X-Marketing-Automation-Test: true` i wyświetla w kartach: kod HTTP (np. `200 OK`), czas odpowiedzi (`142 ms`) oraz podgląd odpowiedzi.

---

### 4.3. Pierwszy krok Journey `SMS` (`send_sms`) + konfiguracja kanału

#### 4.3.1. Konfiguracja kanału SMS (`Ustawienia → Kanały (SMS)`, `/backend/marketing/channels`)
- Wybór dostawcy kartami: **`Twilio`** · **`Vonage`** · **`Custom HTTP SMS Gateway`**.
- Pola konfiguracji (sekrety przez `password-input` + szyfrowanie): Account SID / API Key, Auth Token / Secret, **Nadawca (Sender ID lub numer E.164)** z podglądem limitu 11 znaków alfanumerycznych.
- **Cisza nocna SMS (Quiet Hours):** `switch-field` (domyślnie **ON**: `21:00 – 08:00` czasu kontaktu / organizacji — z `time-picker`), wiadomości trafiające w ciszę nocną są automatycznie kolejkowane na `08:00` następnego dnia.
- **Testowa wysyłka SMS:** pole numeru E.164 + przycisk `Wyślij testowy SMS` (weryfikacja konfiguracji przed użyciem w ścieżce).

#### 4.3.2. Inspektor kroku `Wyślij SMS` w Journey Canvas 2.0

```text
+----------------------------------+  +---------------------------+
| INSPEKTOR: Wyślij SMS            |  | PODGLĄD TELEFONU          |
|                                  |  |  +---------------------+  |
| Treść wiadomości:  [+ Zmienna]   |  |  | 09:41         LTE 🔋|  |
| +------------------------------+ |  |  |     < NordicRoast   |  |
| | Czesc {{customer.firstName}},| |  |  +---------------------+  |
| | Twoja oferta wygasa jutro!   | |  |  |                     |  |
| | Sprawdz: {{trigger.quoteUrl}}| |  |  | +-----------------+ |  |
| | Odpisz STOP aby wypisac.     | |  |  | | Czesc Anna,     | |  |
| +------------------------------+ |  |  | | Twoja oferta    | |  |
|                                  |  |  | | wygasa jutro!   | |  |
| [GSM-7] 112 / 160 znaków · 1 seg |  |  | | Sprawdz:        | |  |
|                                  |  |  | | nr.co/x9k2      | |  |
| (!) Wykryto polskie znaki (ą,ę)  |  |  | | Odpisz STOP aby | |  |
|     UCS-2 podwoi koszt (2 seg.)  |  |  | | wypisac.        | |  |
|     [ Zamień na GSM-7 (1 seg.) ] |  |  | +-----------------+ |  |
|                                  |  |  |  Estymacja: 1 seg.  |  |
| [x] Skracaj i śledź linki        |  |  +---------------------+  |
| [x] Dodaj stopkę opt-out (STOP)  |  |  Podgląd dla: [Anna K. v] |
| [x] Respektuj Ciszę nocną        |  +---------------------------+
+----------------------------------+
```

- **Licznik znaków i segmentów na żywo (krytyczny UX dla SMS):**
  - Automatyczne wykrywanie kodowania:
    - **`GSM-7`:** 160 znaków = 1 segment; wiadomości wieloczęściowe po **153 znaki / segment** (z uwzględnieniem znaków rozszerzonych GSM-7 typu `€`, `[`, `]` liczonych podwójnie).
    - **`UCS-2 (Unicode)`:** 70 znaków = 1 segment; wiadomości wieloczęściowe po **67 znaków / segment**.
  - Czytelny pasek licznika: badge kodowania (`GSM-7` zielony / `UCS-2` amber) + `X / 160 znaków` + **`N segment(y) SMS`**.
  - **Ostrzeżenie kosztowe i 1-klik transliteracja:** gdy treść zawiera polskie znaki diakrytyczne (`ą, ć, ę, ł, ń, ó, ś, ź, ż`) lub emoji powodujące przejście na UCS-2, wyświetla się `Notice` z podświetleniem konkretnych znaków i przyciskiem **`Zamień polskie znaki na GSM-7`** (transliteracja `ą→a, ł→l...` z podglądem oszczędności segmentów i możliwością cofnięcia).
- **Interaktywny podgląd telefonu:**
  - Ramka telefonu z nazwą nadawcy (Sender ID z ustawień kanału), dymkiem wiadomości po podstawieniu przykładowych danych wybranego kontaktu CRM oraz estymacją liczby segmentów **po podstawieniu zmiennych** (ostrzeżenie, jeśli długie imię lub URL zwiększy liczbę segmentów!).
- **Bramki bezpieczeństwa SMS (w `gates.ts`):**
  - Wymagane **`consent.sms = subscribed`** (model 3-stanowy — `unrecorded` i `unsubscribed` są blokowane dla SMS marketingowego) oraz poprawny numer telefonu E.164.
  - Automatyczna obsługa **Quiet Hours** (kolejkowanie) oraz **Smart Guard** (gdy włączony dla ścieżki).
  - Jeśli dostawca SMS nie jest skonfigurowany w `Ustawienia → Kanały`, inspektor pokazuje `banner` ostrzegawczy z linkiem do konfiguracji i blokuje publikację ścieżki.

---

## 5. Przekrojowo: Parytet MCP & Open Mercato AI Assistant (`v0.4.0`)

Wszystkie nowe funkcje `v0.4.0` są dostępne przez istniejący framework `@open-mercato/ai-assistant` (bez własnego serwera MCP ani stron tokenów). Każda operacja zapisu przechodzi przez `CommandBus` i przestrzega twardej zasady **„AI/MCP tworzy szkic lub podgląd — człowiek publikuje i zatwierdza masowe operacje”**.

| Narzędzie MCP (`ai-tools/`) | Komenda `CommandBus` | Kategoria | Polityka bezpieczeństwa |
|---|---|---|---|
| `marketing_automation.get_crm_engagement` | (read query) | Odczyt CRM (Osoba / Firma / Deal) | `read` — zwraca score, zgody, aktywne ścieżki, ostatnie zdarzenia |
| `marketing_automation.get_smart_guard_settings` | (read query) | Odczyt Smart Guard | `read` |
| `marketing_automation.update_smart_guard_draft` | `marketing_automation.settings.update_smart_guard` | Konfiguracja Smart Guard | `requires_human_confirmation` (zwraca diff + `reviewUrl`) |
| `marketing_automation.list_forms` | (read query) | Formularze | `read` |
| `marketing_automation.create_form_draft` | `marketing_automation.forms.create` | Forms Studio | `draft` (zawsze `status: 'draft'`, zwraca `reviewUrl`) |
| `marketing_automation.update_form_draft` | `marketing_automation.forms.update` | Forms Studio | `draft` (zwraca diff pól/DOI + `reviewUrl`) |
| `marketing_automation.list_static_lists` | (read query) | Listy statyczne | `read` |
| `marketing_automation.create_static_list` | `marketing_automation.lists.create` | Listy statyczne | `draft` / bezpieczne utworzenie pustej listy |
| `marketing_automation.preview_csv_import` | `marketing_automation.lists.preview_import` | Import CSV | `read` (walidacja mapowania i podgląd błędów; **import zapisu wymaga potwierdzenia człowieka w UI**) |
| `marketing_automation.get_deliverability_health` | (read query) | Deliverability | `read` (metryki 30d, status webhooków, rekomendacje) |
| `marketing_automation.list_suppressions` | (read query) | Lista supresji | `read` |
| `marketing_automation.add_suppression` | `marketing_automation.suppression.add` | Lista supresji | `requires_human_confirmation` (bezpieczny kierunek: wyłącznie dodanie blokady) |
| `marketing_automation.describe_building_blocks` *(rozszerzone)* | (read) | Canvas 2.0 | `read` — zwraca schematy nowych kroków (`create_deal`, `create_task`, `add_note`, `http_webhook`, `send_sms`), triggerów dealowych i pól `deals.*` w `AudienceBuilder` |

> **Zakazane dla MCP w `v0.4.0`:** publikacja formularza, masowy import CSV z nadawaniem `consent.email = subscribed`, zdjęcie adresu z listy supresji, wysyłka testowego SMS/webhooka do zewnętrznych odbiorców — wyłącznie akcja człowieka w UI z odpowiednim ACL.

---

## 6. Kontrakty BE/API, kolejność wdrażania (PR-y) i checklista QA

### 6.1. Nowe encje i endpointy modułu `marketing_automation` (bez zmian w core)

| Obszar | Nowe encje / rozszerzenia w `data/entities.ts` | Nowe endpointy `api/` |
|---|---|---|
| **CRM Widget & Smart Guard** | Rozszerzenie `lib/external/tables.ts` o `customer_deals`, `customer_deal_people`, `customer_deal_companies`, `customer_deal_stage_transitions`, `customer_person_company_links`; ustawienia Smart Guard w `settings`; pauza kontaktu w `MarketingContactPreference` | `GET /api/marketing_automation/crm/engagement?resourceKind=...&resourceId=...` (zbiorczy dla Osoby/Firmy/Deala), `POST /api/marketing_automation/customers/[id]/pause`, `POST /api/marketing_automation/customers/[id]/enroll` |
| **Forms & DOI** | `MarketingForm`, `MarketingFormSubmission`, `MarketingDoiToken` (lub pole `doiStatus` przy zachowaniu `MarketingConsent.state` bez przedwczesnego `subscribed`) | `GET/POST /api/marketing_automation/forms`, `GET/PUT/DELETE /api/marketing_automation/forms/[id]`, `POST /api/marketing_automation/forms/[id]/publish`, publiczne `POST /api/marketing_automation/public/forms/[slug]/submit`, `GET /api/marketing_automation/public/doi/confirm?token=...`, `POST /api/marketing_automation/public/doi/resend` |
| **Static Lists & CSV** | `MarketingStaticList`, `MarketingStaticListMember` (powiązane z `subjectEntityId`) | `GET/POST /api/marketing_automation/lists`, `GET/PUT/DELETE /api/marketing_automation/lists/[id]`, `GET/POST/DELETE /api/marketing_automation/lists/[id]/members`, `POST /api/marketing_automation/lists/[id]/import/preview`, `POST /api/marketing_automation/lists/[id]/import/commit`, `GET /api/marketing_automation/lists/[id]/export` |
| **Deliverability & Omnichannel** | `MarketingSuppressionEntry`, `MarketingDeliverabilityWebhookConfig`, `MarketingSmsChannelConfig`, `MarketingWebhookSecret` | `GET /api/marketing_automation/deliverability/health`, `GET/PUT /api/marketing_automation/deliverability/webhooks`, `POST /api/marketing_automation/webhooks/deliverability/[provider]/[token]`, `GET/POST/DELETE /api/marketing_automation/suppressions`, `GET/PUT /api/marketing_automation/channels/sms`, `POST /api/marketing_automation/channels/sms/test`, `POST /api/marketing_automation/steps/webhook/test` |

### 6.2. Punkty do szybkiej weryfikacji przez SE przed kodowaniem (`[SE: weryfikacja]`)
1. **Nazwa tabeli powiązań deal–osoba:** `customer_deal_person_links` (obecnie w `lib/external/tables.ts`) vs `customer_deal_people` (w core `0.11.1-develop`) + `customer_deal_companies` i `customer_person_company_links`.
2. **Injection spots i `kind: 'tab'`:** potwierdzić na docelowej wersji core działanie `detail:customers.{person,company,deal}:tabs` oraz kształt `context.resourceKind` / `context.resourceId` (precedens: `workflows/widgets/injection-table.ts`).
3. **Wartości `customer_deals.status`** oznaczające otwarty deal (dla Smart Guard i `deals.openCount`).
4. **Odróżnianie zmiany etapu w `customers.deal.updated`:** odczyt najnowszego rekordu z `customer_deal_stage_transitions` + zapobieganie podwójnemu uruchomieniu.
5. **Uprawnienia i przypisanie użytkownika w `customers.todos.create`** oraz dopuszczalne wartości `activityType` w `customers.activities.create`.
6. **Publiczny routing `frontend/`:** konwencja `/[orgSlug]/lp/[slug]` (analogicznie do istniejącego `frontend/[orgSlug]/portal/marketing-preferences/page.tsx`) oraz ewentualny alias `/lp/[slug]`.

### 6.3. Proponowana kolejność wdrażania (4 logiczne PR-y)

| PR | Zakres | Priorytet | Kluczowe ekrany do weryfikacji przez QA |
|---|---|---|---|
| **PR 1: Deep CRM Integration & Smart Guard** | `widgets/injection-table.ts` + zakładka „Marketing” na Osobie/Firmie/Dealu; Smart Guard (domyślnie OFF, ustawienia + Journey + Broadcast + `/explain`); kroki `create_deal`, `create_task`, `add_note`; triggery `deal.created`, `deal.stage_changed`; warunki `deals.*` w `AudienceBuilder`; szablony `Closed-Lost win-back` i `Closed-Won onboarding`; narzędzia MCP CRM | **P0** | 1) Karta Osoby → zakładka Marketing, 2) Karta Firmy → zakładka Marketing, 3) Karta Deala → zakładka Marketing + badge Smart Guard, 4) Canvas 2.0 z 3 nowymi krokami CRM, 5) `AudienceBuilder` z polami `deals.*`, 6) Szablony Win-back i Onboarding, 7) `/explain` z powodem Smart Guard |
| **PR 2: Static Lists & CSV Import** | Zakładka `Listy statyczne` w `AUDIENCE_TABS`; szczegóły listy + dodawanie z CRM + eksport; 4-krokowy kreator importu CSV z twardą blokadą `Wypisany`; integracja list w `AudienceBuilder` / Broadcasts / Journeys; narzędzia MCP list | **P1** | 8) Lista List Statycznych, 9) Szczegóły listy, 10) Kreator CSV kroki 1–4 (w tym ekran walidacji i banner ochrony wypisanych) |
| **PR 3: Forms Studio, `/lp/[slug]` & DOI** | Lista formularzy w `ACQUISITION_TABS`; Forms Studio split-view (Inline / `/lp/[slug]` / Popup) z `useBrandKit()`; pełny przepływ DOI (mail z `{{doi.confirmUrl}}`, stan `pending_confirmation`, strona potwierdzenia i wygasłego linku); snippet osadzania; narzędzia MCP formularzy | **P1** | 11) Lista formularzy, 12) Forms Studio (Desktop + Mobile), 13) Publiczna strona `/lp/[slug]`, 14) Strona potwierdzenia DOI i wygasłego linku, 15) Modal kodu osadzania |
| **PR 4: Deliverability Health, Webhook & SMS** | Karta dostarczalności w `Przegląd`; ekran `/backend/marketing/deliverability` (metryki, Resend/Postmark/SES, lista supresji, rekomendacje); `/backend/marketing/channels` (SMS); krok `http_webhook` (kreator pól + test); krok `send_sms` (licznik GSM-7/UCS-2 + transliteracja + podgląd telefonu); narzędzia MCP | **P1/P2** | 16) Panel dostarczalności + konfiguracja webhooka + supresja, 17) Inspektor `HTTP / Webhook` (kreator pól + wynik testu), 18) Inspektor `SMS` (ostrzeżenie UCS-2 + przycisk GSM-7 + podgląd telefonu), 19) Ustawienia kanału SMS |

### 6.4. Checklista akceptacyjna QA dla `v0.4.0`
- [ ] Sidebar ma nadal dokładnie **6 pozycji**; wszystkie nowe ekrany mają `navHidden: true` i działające zakładki `MarketingSubNav` + `breadcrumb`.
- [ ] **5 języków (`en/pl/de/es/ko`):** brak surowych kluczy i18n ani hardcoded angielskich etykiet na wszystkich 19 ekranach.
- [ ] **Zero developerskich kontrolek:** wszystkie kolory używają `ColorPickerField` + palety `Brand Kit`, priorytety/metody używają `SegmentedControl`, czasy używają `DurationInput`, a `HTTP / Webhook` otwiera się w wizualnym kreatorze pól (nie surowym JSON-ie).
- [ ] **Stany błędów i puste:** żaden błąd API nie udaje pustego stanu „Brak danych”; wszędzie `DataLoader` / `skeleton` / `ErrorNotice` z ponowieniem.
- [ ] **Smart Guard:** po świeżej instalacji / migracji z `v0.3.0` jest domyślnie **OFF**; po włączeniu wstrzymuje mail promocyjny dla osoby z otwartym dealem, ale **nigdy** nie blokuje maila DOI.
- [ ] **RODO / CSV / DOI:** import CSV z opcją „Zapisany” wymaga pola źródła zgody i **nigdy** nie nadpisuje kontaktu o statusie `Wypisany`; kontakt przed kliknięciem linku DOI ma stan `pending_confirmation` i nie dostaje Broadcastu.
- [ ] **SMS:** wpisanie polskich znaków przełącza licznik na `UCS-2` (70/67 znaków) i wyświetla przycisk „Zamień na GSM-7”; po kliknięciu licznik wraca do `GSM-7` (160/153).
- [ ] **MCP:** żadne narzędzie AI nie publikuje formularza ani nie zapisuje masowego importu zgód bez kroku zatwierdzenia przez człowieka w UI.
