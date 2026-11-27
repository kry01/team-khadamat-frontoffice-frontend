import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import './ChatbotWidget.css';

/**
 * Assistant des prestations.
 *
 * À l'ouverture, l'adhérent choisit un service, puis une question, ou tape
 * librement sa question à tout moment.
 *
 * Chaque envoi transporte le matricule et le sessionId renvoyé par le serveur.
 * Le sessionId est indispensable : sans lui, le serveur ne peut pas compter les
 * échanges sans réponse et ne communiquera jamais le numéro du centre.
 */
const SESSION_KEY = 'chatbotSessionId';

const WELCOME =
    'مرحباً بكم في المساعد الرقمي لمؤسسة الأعمال الاجتماعية لموظفي وزارة الاقتصاد والمالية.';
const PICK_SERVICE = 'يرجى اختيار الخدمة التي تودون الاستفسار عنها :';

/**
 * Adresse de l'appel. Le chatbot vit dans auth-service, joignable via la
 * passerelle. Renseignez dans le .env :
 *   VITE_CHATBOT_URL=http://localhost:8082
 */
const CHATBOT_URL = import.meta.env.VITE_CHATBOT_URL;
const API_BASE = import.meta.env.VITE_API_URL ?? '';

const ROOT = CHATBOT_URL
    ? `${CHATBOT_URL.replace(/\/$/, '')}/api`
    : API_BASE.replace(/\/$/, '').endsWith('/api')
        ? API_BASE.replace(/\/$/, '')
        : `${API_BASE.replace(/\/$/, '')}/api`;

const ASK_URL = `${ROOT}/chatbot/ask`;
const CATEGORIES_URL = `${ROOT}/chatbot/categories`;
const FAQ_URL = `${ROOT}/chatbot/faq`;

export default function ChatbotWidget() {
    const { user, api } = useAuth();

    const [isOpen, setIsOpen] = useState(false);
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState('');
    const [sending, setSending] = useState(false);
    const [contactPhone, setContactPhone] = useState(null);

    // Menu : liste des services, puis questions du service choisi
    const [categories, setCategories] = useState([]);
    const [activeCategory, setActiveCategory] = useState(null);
    const [categoryFaqs, setCategoryFaqs] = useState([]);
    const [loadingMenu, setLoadingMenu] = useState(false);

    const endRef = useRef(null);
    const inputRef = useRef(null);

    useEffect(() => {
        if (!isOpen) return;
        endRef.current?.scrollIntoView({ block: 'end' });
        inputRef.current?.focus();
    }, [isOpen, messages, categoryFaqs, activeCategory]);

    // Les services sont chargés une seule fois, à la première ouverture
    useEffect(() => {
        if (!isOpen || categories.length > 0) return;
        setLoadingMenu(true);
        api
            .get(CATEGORIES_URL)
            .then(({ data }) => setCategories(Array.isArray(data) ? data : []))
            .catch((error) => console.error('Chatbot catégories :', CATEGORIES_URL, error))
            .finally(() => setLoadingMenu(false));
    }, [isOpen, categories.length, api]);

    const openCategory = async (category) => {
        setActiveCategory(category);
        setCategoryFaqs([]);
        setLoadingMenu(true);
        try {
            const { data } = await api.get(FAQ_URL, { params: { category } });
            setCategoryFaqs(Array.isArray(data) ? data : []);
        } catch (error) {
            console.error('Chatbot questions :', FAQ_URL, error);
            setCategoryFaqs([]);
        } finally {
            setLoadingMenu(false);
        }
    };

    const backToServices = () => {
        setActiveCategory(null);
        setCategoryFaqs([]);
    };

    const ask = async (text) => {
        const question = text.trim();
        if (!question || sending) return;

        setMessages((prev) => [...prev, { from: 'user', text: question }]);
        setInput('');
        setSending(true);

        try {
            const { data } = await api.post(ASK_URL, {
                message: question,
                // Le service choisi restreint la recherche
                category: activeCategory ?? undefined,
                sessionId: sessionStorage.getItem(SESSION_KEY) || undefined,
                matricule: user?.matricule,
            });

            if (data?.sessionId) sessionStorage.setItem(SESSION_KEY, data.sessionId);

            setMessages((prev) => [
                ...prev,
                {
                    from: 'bot',
                    text: data?.answer ?? '',
                    suggestions: data?.suggestions ?? [],
                    escalated: Boolean(data?.escalated),
                },
            ]);

            if (data?.escalated && data?.contactPhone) {
                setContactPhone(data.contactPhone);
            }
        } catch (error) {
            // Le détail est indispensable : 404 = mauvaise URL, 403 = route fermée,
            // pas de réponse = mauvais port ou CORS
            console.error(
                'Chatbot :',
                ASK_URL,
                error?.response?.status,
                error?.response?.data ?? error?.message
            );
            setMessages((prev) => [
                ...prev,
                {
                    from: 'bot',
                    text: 'تعذر الاتصال بالخدمة. يرجى المحاولة بعد قليل.',
                    suggestions: [],
                    isError: true,
                },
            ]);
        } finally {
            setSending(false);
        }
    };

    const reset = () => {
        sessionStorage.removeItem(SESSION_KEY);
        setContactPhone(null);
        setMessages([]);
        backToServices();
    };

    // Le menu laisse la place à la conversation dès la première question
    const showMenu = messages.length === 0;

    return (
        <>
            <button
                type="button"
                className="cbw-launcher"
                onClick={() => setIsOpen((open) => !open)}
                aria-label={isOpen ? 'إغلاق المساعد' : 'المساعد الرقمي'}
            >
                {isOpen ? '×' : '💬'}
            </button>

            {isOpen && (
                <section className="cbw-panel" dir="rtl" lang="ar">
                    <header className="cbw-header">
                        <div>
                            <h2>المساعد الرقمي</h2>
                            <p>أسئلتكم حول الخدمات الاجتماعية</p>
                        </div>
                        <button type="button" onClick={reset} className="cbw-reset">
                            محادثة جديدة
                        </button>
                    </header>

                    <div className="cbw-messages">
                        <p className="cbw-bubble cbw-bubble--bot">{WELCOME}</p>

                        {showMenu && (
                            <>
                                {activeCategory ? (
                                    <>
                                        <div className="cbw-menu-head">
                                            <span className="cbw-menu-title">{activeCategory}</span>
                                            <button type="button" className="cbw-back" onClick={backToServices}>
                                                ← العودة إلى الخدمات
                                            </button>
                                        </div>

                                        {loadingMenu && <p className="cbw-typing">جاري التحميل…</p>}

                                        {!loadingMenu && categoryFaqs.length === 0 && (
                                            <p className="cbw-typing">لا توجد أسئلة في هذه الخدمة.</p>
                                        )}

                                        <ul className="cbw-choices">
                                            {categoryFaqs.map((faq, index) => (
                                                <li key={index}>
                                                    <button type="button" onClick={() => ask(faq.question)}>
                                                        {faq.question}
                                                    </button>
                                                </li>
                                            ))}
                                        </ul>
                                    </>
                                ) : (
                                    <>
                                        <p className="cbw-bubble cbw-bubble--bot">{PICK_SERVICE}</p>

                                        {loadingMenu && <p className="cbw-typing">جاري التحميل…</p>}

                                        <ul className="cbw-choices cbw-choices--grid">
                                            {categories.map((category) => (
                                                <li key={category}>
                                                    <button type="button" onClick={() => openCategory(category)}>
                                                        {category}
                                                    </button>
                                                </li>
                                            ))}
                                        </ul>
                                    </>
                                )}
                            </>
                        )}

                        {messages.map((message, index) => (
                            <div key={index} className={`cbw-row cbw-row--${message.from}`}>
                                <p
                                    className={`cbw-bubble cbw-bubble--${message.from} ${
                                        message.escalated ? 'cbw-bubble--escalated' : ''
                                    } ${message.isError ? 'cbw-bubble--error' : ''}`}
                                >
                                    {message.text}
                                </p>

                                {message.suggestions?.length > 0 && (
                                    <ul className="cbw-choices">
                                        {message.suggestions.map((faq, i) => (
                                            <li key={i}>
                                                <button type="button" onClick={() => ask(faq.question)}>
                                                    {faq.question}
                                                </button>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>
                        ))}

                        {!showMenu && (
                            <button type="button" className="cbw-back cbw-back--inline" onClick={reset}>
                                ← العودة إلى الخدمات
                            </button>
                        )}

                        {sending && <p className="cbw-typing">جاري البحث…</p>}
                        <div ref={endRef} />
                    </div>

                    {contactPhone && (
                        <a className="cbw-call" href={`tel:${String(contactPhone).replace(/\s/g, '')}`}>
                            اتصل بمركز العلاقة مع المنخرطين : {contactPhone}
                        </a>
                    )}

                    <form
                        className="cbw-composer"
                        onSubmit={(event) => {
                            event.preventDefault();
                            ask(input);
                        }}
                    >
                        <input
                            ref={inputRef}
                            value={input}
                            onChange={(event) => setInput(event.target.value)}
                            placeholder="اكتب سؤالك هنا"
                            maxLength={500}
                        />
                        <button type="submit" disabled={sending || !input.trim()}>
                            إرسال
                        </button>
                    </form>
                </section>
            )}
        </>
    );
}
