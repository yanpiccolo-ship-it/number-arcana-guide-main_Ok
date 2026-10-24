import { useState } from 'react';
import { Language, translations } from '@/lib/translations';
import { appConfig } from '@/lib/appConfig';
import { useAppContent, getContentValue, getNumberMeaning } from '@/hooks/useAppContent';
import { useAppSettings, getSettingValue, getSettingBoolean } from '@/hooks/useAppSettings';
import {
  calculateDestinyNumber,
  calculateSoulNumber,
  calculatePersonalityNumber,
  calculatePersonalYearNumber,
  reduceForTarot,
  NumerologyResult,
} from '@/lib/numerology';
import { supabase } from '@/integrations/supabase/client';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { LanguageSelector } from './LanguageSelector';
import { ResultCard } from './ResultCard';
import { PremiumUpsell } from './PremiumUpsell';
import { Sparkles, Mail, Calendar, User } from 'lucide-react';
import { toast } from '@/hooks/use-toast';

interface NumerologyResults {
  destiny: NumerologyResult | null;
  soul: NumerologyResult | null;
  personality: NumerologyResult | null;
  personalYear: NumerologyResult | null;
}

export const NumerologyCalculator = () => {
  const [language, setLanguage] = useState<Language>('en');
  const [fullName, setFullName] = useState('');
  const [birthDay, setBirthDay] = useState('');
  const [birthMonth, setBirthMonth] = useState('');
  const [birthYear, setBirthYear] = useState('');
  const [email, setEmail] = useState('');
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear().toString());
  const [showTarot, setShowTarot] = useState(true);
  const [isCalculating, setIsCalculating] = useState(false);
  const [results, setResults] = useState<NumerologyResults>({
    destiny: null,
    soul: null,
    personality: null,
    personalYear: null,
  });

  // Fetch dynamic content and settings from database
  const { data: dynamicContent } = useAppContent(language);
  const { data: settings } = useAppSettings();
  
  // Static translations as fallback
  const staticT = translations[language];
  
  // Helper to get text - tries database first, falls back to static
  const getText = (key: string): string => {
    const dbValue = getContentValue(dynamicContent, key, '');
    return dbValue || staticT[key] || key;
  };

  // Helper to get number meaning from database or static
  const getMeaning = (num: number): string => {
    const dbMeaning = getNumberMeaning(dynamicContent, num);
    return dbMeaning || '';
  };

  const days = Array.from({ length: 31 }, (_, i) => i + 1);
  const months = Array.from({ length: 12 }, (_, i) => i + 1);
  const currentYearNum = new Date().getFullYear();
  const years = Array.from({ length: 100 }, (_, i) => currentYearNum - i);

  const validateEmail = (email: string) => {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
  };

  const handleCalculate = () => {
    if (!fullName.trim() || !birthDay || !birthMonth || !birthYear || !email) {
      toast({
        title: getText('fillRequired'),
        variant: 'destructive',
      });
      return;
    }

    if (!validateEmail(email)) {
      toast({
        title: getText('invalidEmail'),
        variant: 'destructive',
      });
      return;
    }

    setIsCalculating(true);

    // Calculate numerology results
    const destiny = calculateDestinyNumber(fullName);
    const soul = calculateSoulNumber(fullName);
    const personality = calculatePersonalityNumber(fullName);
    const personalYear = calculatePersonalYearNumber(
      parseInt(birthDay),
      parseInt(birthMonth),
      parseInt(currentYear)
    );

    // Build archetype binomial string for Mailchimp (T_ARCH merge tag)
    const destinyBinomial = reduceForTarot(destiny.finalNumber);
    const archetypeString = destinyBinomial.masterNumber 
      ? `${destinyBinomial.masterNumber} + ${destinyBinomial.reducedNumber}`
      : String(destiny.finalNumber);

    // Send to Mailchimp via edge function (non-blocking)
    const mailchimpApiKey = getSettingValue(settings, 'mailchimp_api_key', '');
    if (mailchimpApiKey) {
      supabase.functions.invoke('mailchimp-subscribe', {
        body: {
          email,
          name: fullName,
          numerologyResult: destiny.finalNumber,
          archetypeResult: archetypeString,
        },
      }).catch(err => console.error('Mailchimp subscription error:', err));
    }

    // Small delay for visual feedback
    setTimeout(() => {
      setResults({
        destiny,
        soul,
        personality,
        personalYear,
      });
      setIsCalculating(false);
    }, 500);
  };

  const hasResults = results.destiny !== null;

  return (
    <div className="min-h-screen bg-background">
      {/* Header - Compact */}
      <header className="border-b border-border/50 py-2 px-4">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 gold-accent" />
            <span className="font-serif text-sm font-medium">
              {getContentValue(dynamicContent, 'app_name', appConfig.branding.appName)}
            </span>
          </div>
          <LanguageSelector language={language} onLanguageChange={setLanguage} />
        </div>
      </header>

      {/* Hero Section - Compact */}
      <section className="py-4 px-4">
        <div className="max-w-3xl mx-auto text-center">
          <h1 className="font-serif text-2xl md:text-3xl font-light tracking-tight text-foreground mb-1">
            {getText('title')}
          </h1>
          <p className="text-sm text-muted-foreground max-w-xl mx-auto">
            {getText('subtitle')}
          </p>
        </div>
      </section>

      {/* Calculator Form - Compact */}
      <section className="px-4 pb-4">
        <div className="max-w-2xl mx-auto">
          <div className="card-elegant space-y-4 p-4 md:p-5">
            {/* Name Input */}
            <div className="space-y-1">
              <Label htmlFor="fullName" className="flex items-center gap-2 text-xs font-medium">
                <User className="w-3 h-3 opacity-60" />
                {getText('fullName')}
              </Label>
              <Input
                id="fullName"
                placeholder={getText('fullNamePlaceholder')}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="input-elegant h-9 text-sm"
              />
            </div>

            {/* Date of Birth */}
            <div className="space-y-1">
              <Label className="flex items-center gap-2 text-xs font-medium">
                <Calendar className="w-3 h-3 opacity-60" />
                {getText('dateOfBirth')}
              </Label>
              <div className="grid grid-cols-3 gap-2">
                <Select value={birthDay} onValueChange={setBirthDay}>
                  <SelectTrigger className="input-elegant h-9 text-sm">
                    <SelectValue placeholder={getText('day')} />
                  </SelectTrigger>
                  <SelectContent>
                    {days.map((day) => (
                      <SelectItem key={day} value={day.toString()}>{day}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select value={birthMonth} onValueChange={setBirthMonth}>
                  <SelectTrigger className="input-elegant h-9 text-sm">
                    <SelectValue placeholder={getText('month')} />
                  </SelectTrigger>
                  <SelectContent>
                    {months.map((month) => (
                      <SelectItem key={month} value={month.toString()}>{month}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select value={birthYear} onValueChange={setBirthYear}>
                  <SelectTrigger className="input-elegant h-9 text-sm">
                    <SelectValue placeholder={getText('year')} />
                  </SelectTrigger>
                  <SelectContent>
                    {years.map((year) => (
                      <SelectItem key={year} value={year.toString()}>{year}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Email Input */}
            <div className="space-y-1">
              <Label htmlFor="email" className="flex items-center gap-2 text-xs font-medium">
                <Mail className="w-3 h-3 opacity-60" />
                {getText('email')}
              </Label>
              <Input
                id="email"
                type="email"
                placeholder={getText('emailPlaceholder')}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input-elegant h-9 text-sm"
              />
              <p className="text-[10px] text-muted-foreground">{getText('emailRequired')}</p>
            </div>

            {/* Tarot Toggle & Calculate Button Row */}
            <div className="flex items-center justify-between gap-4 pt-2 border-t border-border/50">
              <div className="flex items-center gap-2">
                <Switch
                  id="tarot-toggle"
                  checked={showTarot}
                  onCheckedChange={setShowTarot}
                />
                <Label htmlFor="tarot-toggle" className="text-xs font-medium cursor-pointer flex items-center gap-1">
                  <Sparkles className="w-3 h-3 gold-accent" />
                  {getText('tarotToggle')}
                </Label>
              </div>

              <button
                onClick={handleCalculate}
                disabled={isCalculating}
                className="btn-calculate disabled:opacity-50 disabled:cursor-not-allowed text-sm px-6 py-2"
              >
                {isCalculating ? getText('calculating') : getText('calculate')}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Results Section - Full Content + Premium Upsell at bottom */}
      {hasResults && (
        <section className="px-4 pb-4">
          <div className="max-w-2xl mx-auto">
            <h2 className="font-serif text-lg text-center mb-3 fade-in">{getText('yourResults')}</h2>

            <div className="space-y-3">
              {results.destiny && (
                <ResultCard
                  title={getText('destinyNumber')}
                  description={getText('destinyDescription')}
                  result={results.destiny}
                  language={language}
                  showTarot={showTarot}
                  type="letters"
                  delay={0}
                  dynamicMeaning={getMeaning(results.destiny.finalNumber)}
                />
              )}

              {results.soul && (
                <ResultCard
                  title={getText('soulNumber')}
                  description={getText('soulDescription')}
                  result={results.soul}
                  language={language}
                  showTarot={showTarot}
                  type="vowels"
                  delay={100}
                  dynamicMeaning={getMeaning(results.soul.finalNumber)}
                />
              )}

              {results.personality && (
                <ResultCard
                  title={getText('personalityNumber')}
                  description={getText('personalityDescription')}
                  result={results.personality}
                  language={language}
                  showTarot={showTarot}
                  type="consonants"
                  delay={200}
                  dynamicMeaning={getMeaning(results.personality.finalNumber)}
                />
              )}

              {results.personalYear && (
                <ResultCard
                  title={getText('personalYearNumber')}
                  description={getText('personalYearDescription')}
                  result={results.personalYear}
                  language={language}
                  showTarot={showTarot}
                  type="personal"
                  delay={300}
                  dynamicMeaning={getMeaning(results.personalYear.finalNumber)}
                />
              )}
            </div>

            {/* Premium Upsell at the very end */}
            {getSettingBoolean(settings, 'premium_enabled', true) && (
              <PremiumUpsell language={language} dynamicContent={dynamicContent} settings={settings} />
            )}
          </div>
        </section>
      )}

      {/* SEO / GEO FAQs: placed after the report offer and before the footer */}
      <section aria-labelledby="faq-heading" className="px-4 py-8 border-t border-border/30">
        <div className="max-w-3xl mx-auto">
          <h2 id="faq-heading" className="font-serif text-xl md:text-2xl text-center mb-2">
            {language === 'es' ? 'Preguntas frecuentes sobre numerología' : language === 'it' ? 'Domande frequenti sulla numerologia' : 'Numerology Calculator: Frequently Asked Questions'}
          </h2>
          <p className="text-sm text-muted-foreground text-center mb-5">
            {language === 'es'
              ? 'Respuestas sobre los números personales, el cálculo numerológico y los informes personalizados.'
              : language === 'it'
                ? 'Risposte sui numeri personali, il calcolo numerologico e i report personalizzati.'
                : 'Answers about personal numbers, numerology calculations, and personalized reports.'}
          </p>
          <div className="space-y-3">
            {(language === 'es' ? [
              ['¿Qué es una calculadora de numerología?', 'Es una herramienta que aplica métodos numerológicos tradicionales a datos como el nombre y la fecha de nacimiento para ofrecer una interpretación simbólica y una oportunidad de reflexión personal.'],
              ['¿Qué números calcula esta herramienta?', 'Calcula el número del destino, el número del alma, el número de personalidad y el número del año personal, según los datos que introduzcas.'],
              ['¿Cómo se calcula el número del destino?', 'En la numerología basada en el nombre, se asignan valores numéricos a las letras y se reducen siguiendo las reglas del método utilizado. La interpretación es simbólica, no una predicción científica.'],
              ['¿Qué representa el número del alma?', 'Tradicionalmente, se asocia con deseos internos y motivaciones personales y se calcula a partir de las vocales del nombre.'],
              ['¿Qué representa el número de personalidad?', 'En la numerología tradicional, se interpreta como una representación simbólica de cómo una persona puede mostrarse ante los demás y se calcula a partir de las consonantes del nombre.'],
              ['¿Qué es el año personal?', 'Es un cálculo numerológico anual que combina el día y el mes de nacimiento con el año elegido para ofrecer un tema simbólico de reflexión.'],
              ['¿Necesito mi nombre completo y fecha de nacimiento?', 'Para obtener los resultados de esta calculadora, introduce tu nombre y fecha de nacimiento en los campos solicitados. Utiliza únicamente información que te sientas cómoda compartiendo.'],
              ['¿En qué consiste el informe numerológico completo?', 'El informe de pago ofrece una lectura ampliada de los resultados. Revisa la descripción y el precio que aparecen en la sección del informe antes de comprar.'],
              ['¿La numerología puede predecir el futuro?', 'La numerología es una práctica interpretativa y espiritual, no un método científicamente validado para predecir acontecimientos ni sustituye el asesoramiento profesional.'],
            ] : language === 'it' ? [
              ['Che cos’è una calcolatrice numerologica?', 'È uno strumento che applica metodi numerologici tradizionali al nome e alla data di nascita per proporre un’interpretazione simbolica e uno spunto di riflessione personale.'],
              ['Quali numeri calcola questo strumento?', 'Calcola il numero del destino, il numero dell’anima, il numero della personalità e il numero dell’anno personale in base ai dati inseriti.'],
              ['Come si calcola il numero del destino?', 'Nella numerologia basata sul nome, alle lettere vengono assegnati valori numerici che si riducono secondo le regole del metodo utilizzato. L’interpretazione è simbolica, non una previsione scientifica.'],
              ['Che cosa rappresenta il numero dell’anima?', 'Tradizionalmente è associato ai desideri interiori e alle motivazioni personali e viene calcolato a partire dalle vocali del nome.'],
              ['Che cosa rappresenta il numero della personalità?', 'Nella numerologia tradizionale rappresenta simbolicamente il modo in cui una persona può apparire agli altri e viene calcolato a partire dalle consonanti del nome.'],
              ['Che cos’è l’anno personale?', 'È un calcolo numerologico annuale che combina giorno e mese di nascita con l’anno scelto per offrire un tema simbolico di riflessione.'],
              ['Servono il nome completo e la data di nascita?', 'Per ottenere i risultati, inserisci il nome e la data di nascita nei campi richiesti. Condividi solo le informazioni che ti senti a tuo agio a fornire.'],
              ['Che cosa include il report numerologico completo?', 'Il report a pagamento offre una lettura più approfondita dei risultati. Prima dell’acquisto, consulta la descrizione e il prezzo mostrati nella sezione dedicata.'],
              ['La numerologia può predire il futuro?', 'La numerologia è una pratica interpretativa e spirituale, non un metodo scientificamente convalidato per prevedere eventi e non sostituisce una consulenza professionale.'],
            ] : [
              ['What is a numerology calculator?', 'It is a tool that applies traditional numerology methods to details such as a name and date of birth to offer a symbolic interpretation and a prompt for personal reflection.'],
              ['Which numbers does this calculator provide?', 'It calculates the Destiny Number, Soul Number, Personality Number, and Personal Year Number based on the information you enter.'],
              ['How is the Destiny Number calculated?', 'In name-based numerology, letters are assigned numerical values and reduced according to the method being used. The interpretation is symbolic, not a scientific prediction.'],
              ['What does the Soul Number represent?', 'Traditionally, it is associated with inner wishes and personal motivations and is calculated from the vowels in a name.'],
              ['What does the Personality Number represent?', 'In traditional numerology, it symbolically describes how a person may present themselves to others and is calculated from the consonants in a name.'],
              ['What is a Personal Year Number?', 'It is an annual numerology calculation combining the day and month of birth with a selected year to suggest a symbolic theme for reflection.'],
              ['Do I need my full name and date of birth?', 'To receive results from this calculator, enter your name and birth date in the requested fields. Only share information you feel comfortable providing.'],
              ['What is included in the full numerology report?', 'The paid report provides an expanded reading of your results. Review the report description and displayed price in the report section before purchasing.'],
              ['Can numerology predict the future?', 'Numerology is an interpretive and spiritual practice, not a scientifically validated way to predict events, and it does not replace professional advice.'],
            ]).map(([question, answer]) => (
              <details key={question} className="rounded-lg border border-border/60 px-4 py-3">
                <summary className="cursor-pointer font-medium text-sm md:text-base">{question}</summary>
                <p className="pt-3 text-sm text-muted-foreground leading-relaxed">{answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Footer Branding */}
      <footer className="mt-2 pt-6 border-t border-border/30 text-center pb-4">
        <p className="text-[10px] text-muted-foreground font-serif italic tracking-wider">
          Design by Just Bee Brand Agency
        </p>
      </footer>
    </div>
  );
};
