import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '../common/theme.css'
import { ACCENT_CHOICES } from '../common/accent'
import { applyAccent } from '../common/accent'
import {
  getSettingRaw,
  send,
  sendTyped,
  subscribe,
  type AppState,
  type BookmarkUi,
  type HistoryItemUi,
} from '../common/bridge'

type Section = 'general' | 'privacy' | 'profiles' | 'permissions' | 'bookmarks' | 'history' | 'downloads' | 'passwords' | 'extensions' | 'about'

type PwRow = { id: number; origin: string; username: string; updatedAt: number }
type ScriptRow = { id: number; name: string; matches: string; code: string; enabled: boolean }

const SECTIONS: { id: Section; label: string }[] = [
  { id: 'general', label: 'عام' },
  { id: 'profiles', label: 'الملفات الشخصية' },
  { id: 'permissions', label: 'الأذونات' },
  { id: 'privacy', label: 'الخصوصية' },
  { id: 'bookmarks', label: 'المفضلة' },
  { id: 'history', label: 'السجل' },
  { id: 'downloads', label: 'التنزيلات' },
  { id: 'passwords', label: 'كلمات المرور' },
  { id: 'extensions', label: 'الإضافات' },
  { id: 'about', label: 'حول' },
]

const ENGINES = [
  { id: 'google', label: 'Google' },
  { id: 'bing', label: 'Bing' },
  { id: 'duckduckgo', label: 'DuckDuckGo' },
  { id: 'custom', label: 'مخصص' },
]

function App() {
  // Phase 7: follow the app theme (dark default) on <html data-theme>.
  useEffect(() => {
    return subscribe((s2) => {
      applyAccent(s2)
      document.documentElement.setAttribute(
        'data-theme',
        s2.lightTheme ? 'light' : 'dark',
      )
    })
  }, [])
  const [state, setState] = useState<AppState | null>(null)
  const [section, setSection] = useState<Section>(() => {
    // Menu items link to specific sections: settings.html#history etc.
    const h = window.location.hash.replace('#', '')
    return (['general', 'privacy', 'profiles', 'permissions', 'bookmarks',
             'history', 'downloads', 'passwords', 'extensions',
             'about'] as Section[]).includes(h as Section)
      ? (h as Section)
      : 'general'
  })
  const [clearNote, setClearNote] = useState('')
  const [filter, setFilter] = useState('')
  const [historyQuery, setHistoryQuery] = useState('')
  const [historyRows, setHistoryRows] = useState<HistoryItemUi[]>([])
  const [bookmarkQuery, setBookmarkQuery] = useState('')
  const [newProfileName, setNewProfileName] = useState('')
  const [confirmOpen, setConfirmOpen] = useState<number | null>(null)
  // Phase 10: password manager + extensions management.
  const [pwRows, setPwRows] = useState<PwRow[]>([])
  const [pwNote, setPwNote] = useState('')
  const [scripts, setScripts] = useState<ScriptRow[]>([])
  const [usName, setUsName] = useState('')
  const [usMatches, setUsMatches] = useState('')
  const [usCode, setUsCode] = useState('')
  const [usNote, setUsNote] = useState('')
  const [updateNote, setUpdateNote] = useState('')
  const [homepage, setHomepage] = useState('')
  const [homeNote, setHomeNote] = useState('')
  const [updateCheckEnabled, setUpdateCheckEnabled] = useState(true)

  useEffect(() => {
    // getSetting replies with a plain (non-JSON) string: read via sendRaw.
    void getSettingRaw('homepage')
      .then((v) => setHomepage(v))
      .catch(() => {})
    void getSettingRaw('updateCheckEnabled')
      .then((v) => setUpdateCheckEnabled(v !== '0'))
      .catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (section === 'passwords') loadPw()
    if (section === 'extensions') loadScripts()
    if (section === 'history') runHistorySearch(historyQuery)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section])

  const loadPw = () => {
    void send({ type: 'pwList' }).then((raw) => {
      try {
        const parsed = JSON.parse(raw as string) as { items: PwRow[] }
        setPwRows(parsed.items || [])
      } catch { /* ignore */ }
    }).catch(() => {})
  }
  const loadScripts = () => {
    void send({ type: 'usList' }).then((raw) => {
      try {
        const parsed = JSON.parse(raw as string) as { items: ScriptRow[] }
        setScripts(parsed.items || [])
      } catch { /* ignore */ }
    }).catch(() => {})
  }

  useEffect(
    () =>
      subscribe((s) => {
        setState(s)
      }),
    [],
  )

  const go = (req: Parameters<typeof send>[0]) => {
    void send(req).catch((err) => console.error(err))
  }

  // Settings filter (Phase 11.5): as you type, rows in the active section
  // that don't match are hidden — a quick way to find a specific option.
  useEffect(() => {
    const root = document.querySelector('.settings-root section')
    if (!root) return
    const q = filter.trim().toLowerCase()
    for (const el of Array.from(root.children)) {
      const text = (el.textContent || '').toLowerCase()
      ;(el as HTMLElement).style.display = !q || text.includes(q) ? '' : 'none'
    }
  }, [section, filter, state])

  const runHistorySearch = (query: string) => {
    void sendTyped<{ items: HistoryItemUi[] }>({
      type: 'searchHistory',
      query,
      limit: 100,
    })
      .then((res) => setHistoryRows(res.items ?? []))
      .catch((err) => console.error(err))
  }

  if (!state || !state.privacy) return <div className="settings-root" />
  const p = state.privacy

  const filteredBookmarks: BookmarkUi[] = state.bookmarks.filter(
    (b) =>
      !bookmarkQuery ||
      b.title.toLowerCase().includes(bookmarkQuery.toLowerCase()) ||
      b.url.toLowerCase().includes(bookmarkQuery.toLowerCase()),
  )

  return (
    <div className="settings-root">
      <h1>الإعدادات</h1>

      <div className="settings-tabs" role="tablist">
        {SECTIONS.map((sec) => (
          <button
            key={sec.id}
            className={'settings-tab' + (section === sec.id ? ' on' : '')}
            role="tab"
            aria-selected={section === sec.id}
            onClick={() => {
              setSection(sec.id)
              setFilter('')
            }}
          >
            {sec.label}
          </button>
        ))}
      </div>

      <input
        className="settings-filter text-input"
        type="search"
        placeholder="ابحث في الإعدادات…"
        aria-label="بحث في الإعدادات"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
      />

      {state.dbNote && <p className="note warn">{state.dbNote}</p>}

      {section === 'general' && (
        <section>
          <h2>عام</h2>
          <label className="toggle-row">
            <input
              type="checkbox"
              checked={state.restoreSession}
              onChange={(e) =>
                go({ type: 'setRestoreSession', enabled: e.target.checked })
              }
            />
            <span>استعادة التبويبات المفتوحة عند بدء التشغيل.</span>
          </label>

          <label className="toggle-row">
            <input
              type="checkbox"
              checked={state.lightTheme}
              onChange={(e) =>
                go({ type: 'setLightTheme', enabled: e.target.checked })
              }
            />
            <span>سمة فاتحة للواجهة (الافتراضي داكن).</span>
          </label>

          <h3>لون الواجهة</h3>
          <div className="accent-picker">
            {ACCENT_CHOICES.map((c) => (
              <button
                key={c.color}
                title={c.name}
                aria-label={c.name}
                className={'swatch' + (state.accent === c.color ? ' on' : '')}
                style={{ background: c.color }}
                onClick={() => {
                  applyAccent({ ...state, accent: c.color } as AppState)
                  go({ type: 'setSetting', key: 'accent', value: c.color })
                }}
              />
            ))}
          </div>
          <div className="hint">يُطبّق فوراً على كل واجهات المتصفح.</div>

          <h3>الصفحة الرئيسية (زر المنزل)</h3>
          <div className="row-inline">
            <input
              className="text-input"
              dir="ltr"
              placeholder="اتركه فارغاً لفتح صفحة التبويب الجديد"
              value={homepage}
              onChange={(e) => setHomepage(e.target.value)}
            />
            <button
              className="btn"
              onClick={() => {
                const v = homepage.trim()
                if (v && !(v.startsWith('http://') || v.startsWith('https://'))) {
                  setHomeNote('يجب أن يكون الرابط http أو https')
                  return
                }
                void sendTyped<{ ok: boolean }>({
                  type: 'setSetting',
                  key: 'homepage',
                  value: v,
                })
                  .then(() => setHomeNote(v ? 'تم الحفظ ✓' : 'تم الحفظ — صفحة التبويب الجديد ✓'))
                  .catch(() => setHomeNote('تعذر الحفظ'))
              }}
            >
              حفظ
            </button>
          </div>
          {homeNote && <p className="note">{homeNote}</p>}

          <h3>التحديثات</h3>
          <label className="toggle-row">
            <input
              type="checkbox"
              checked={updateCheckEnabled}
              onChange={(e) => {
                setUpdateCheckEnabled(e.target.checked)
                void sendTyped<{ ok: boolean }>({
                  type: 'setSetting',
                  key: 'updateCheckEnabled',
                  value: e.target.checked ? '1' : '0',
                }).catch(() => {})
              }}
            />
            <span>
              فحص تلقائي يومي للتحديثات (طلب HTTPS مجهول واحد يومياً من
              GitHub). يمكنك إيقافه بالكامل.
            </span>
          </label>

          <h3>محرك البحث الافتراضي</h3>
          {ENGINES.map((engine) => (
            <label key={engine.id} className="toggle-row">
              <input
                type="radio"
                name="engine"
                checked={state.searchEngine.id === engine.id}
                onChange={() =>
                  go({
                    type: 'setSearchEngine',
                    id: engine.id,
                    custom: state.searchEngine.custom,
                  })
                }
              />
              {engine.label}
            </label>
          ))}
        </section>
      )}

      {section === 'profiles' && (
        <section>
          <h2>الملفات الشخصية</h2>
          <p className="privacy-note">
            كل ملف شخصي له مجلد منفصل تماماً: قاعدة بيانات خاصة (مفضلة، سجل،
            تنزيلات)، إعدادات، ملفات تعريف ارتباط وذاكرة CEF. التبديل يغلق
            تبويبات الجلسة الحالية ويستعيد جلسة الملف الشخصي المختار.
          </p>
          <ul className="exceptions">
            {state.profiles.map((prof) => (
              <li key={prof.id} className="bookmark-row">
                <strong>{prof.name}</strong>
                {prof.active && <span className="note"> (نشط)</span>}
                {!prof.active && (
                  <span style={{ display: 'flex', gap: 8 }}>
                    <button
                      className="btn small"
                      onClick={() => go({ type: 'switchProfile', id: prof.id })}
                    >
                      التبديل إليه
                    </button>
                    {state.profiles.length > 1 && (
                      <button
                        className="btn small"
                        onClick={() => go({ type: 'deleteProfile', id: prof.id })}
                      >
                        حذف
                      </button>
                    )}
                  </span>
                )}
              </li>
            ))}
          </ul>
          <div className="btn-row">
            <input
              className="search-input"
              type="text"
              placeholder="اسم الملف الشخصي الجديد…"
              aria-label="اسم الملف الشخصي"
              value={newProfileName}
              onChange={(e) => setNewProfileName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && newProfileName.trim()) {
                  go({ type: 'addProfile', name: newProfileName.trim() })
                  setNewProfileName('')
                }
              }}
            />
            <button
              className="btn"
              disabled={!newProfileName.trim()}
              onClick={() => {
                go({ type: 'addProfile', name: newProfileName.trim() })
                setNewProfileName('')
              }}
            >
              إنشاء ملف شخصي
            </button>
          </div>
        </section>
      )}

      {section === 'permissions' && (
        <section>
          <h2>أذونات المواقع</h2>
          <p className="privacy-note">
            كل إذن يبدأ بحالة "اسأل" — تظهر فقاعة في شريط الأدوات عند الطلب.
            القرارات المحفوظة تخص الملف الشخصي الحالي فقط، ويمكن سحبها في أي
            وقت. التبويبات الخاصة لا تخزّن قرارات الأذونات.
          </p>
          {state.permissions.length === 0 && (
            <p className="privacy-note">لا قرارات محفوظة بعد.</p>
          )}
          <ul className="exceptions">
            {state.permissions.map((perm) => (
              <li key={perm.host + ":" + perm.perm} className="bookmark-row">
                <code>{perm.host}</code>
                <span>{perm.perm}</span>
                <span className="note">
                  {perm.decision === 1 ? 'مسموح' : 'مرفوض'}
                </span>
                <button
                  className="btn small"
                  onClick={() =>
                    go({
                      type: 'setPermission',
                      host: perm.host,
                      perm: perm.perm,
                      decision: perm.decision === 1 ? 2 : 1,
                    })
                  }
                >
                  {perm.decision === 1 ? 'تحويل إلى رفض' : 'تحويل إلى سماح'}
                </button>
                <button
                  className="btn small"
                  onClick={() =>
                    go({
                      type: 'resetPermission',
                      host: perm.host,
                      perm: perm.perm,
                    })
                  }
                >
                  سحب (إعادة السؤال)
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {section === 'privacy' && (
        <section>
          <h2>حجب الإعلانات والمتتبعات</h2>
          <label className="toggle-row">
            <input
              type="checkbox"
              checked={p.enabled}
              onChange={(e) =>
                go({ type: 'setBlockingEnabled', enabled: e.target.checked })
              }
            />
            <span>
              حجب الإعلانات والمتتبعات (شبكةً) — مستوى الشبكة فقط: لا إزالة
              عناصر من الصفحة.
            </span>
          </label>

          <h3>القوائم</h3>
          <ul className="lists">
            {p.lists.map((list) => (
              <li key={list.name} className={p.disabledLists?.includes(list.name) ? 'list-off' : ''}>
                <label className="list-toggle">
                  <input
                    type="checkbox"
                    checked={!p.disabledLists?.includes(list.name)}
                    onChange={(e) =>
                      go({ type: 'setListEnabled', name: list.name, enabled: e.target.checked })
                    }
                  />
                  <strong>{list.name}</strong>
                </label>
                {' '}
                {list.rules.toLocaleString('ar')} قاعدة؛{' '}
                {list.updated ? `آخر تحديث: ${list.updated}` : 'لم يُحدَّث بعد'}؛
                الحالة: {list.status}
                <div className="list-url">{list.url}</div>
              </li>
            ))}
          </ul>
          <button
            className="btn"
            disabled={p.updating}
            onClick={() => go({ type: 'updateFilterLists' })}
          >
            {p.updating ? 'جارٍ التحديث…' : 'تحديث القوائم الآن'}
          </button>

          <h3>نظام أسماء المواقع (DNS)</h3>
          <p className="privacy-note">
            بروتوكول مشفّر (DNS عبر HTTPS) — يُطبّق عند إعادة تشغيل المتصفح.
            الافتراضي: DNS النظام.
          </p>
          <div className="dns-picker">
            {[
              { id: '', label: 'افتراضي (النظام)' },
              { id: 'https://dns.google/dns-query', label: 'Google' },
              { id: 'https://cloudflare-dns.com/dns-query', label: 'Cloudflare' },
              { id: 'https://dns.quad9.net/dns-query', label: 'Quad9' },
            ].map((opt) => (
              <label key={opt.id} className="toggle-row">
                <input
                  type="radio"
                  name="dns"
                  checked={state.dnsResolver === opt.id}
                  onChange={() => go({ type: 'setDnsResolver', resolver: opt.id })}
                />
                <span>{opt.label}</span>
              </label>
            ))}
          </div>

          <h3>استثناءات المواقع (حجب معطّل)</h3>
          {p.siteExceptions.length === 0 && (
            <p className="privacy-note">لا استثناءات — الحجب مفعّل لكل المواقع.</p>
          )}
          <ul className="exceptions">
            {p.siteExceptions.map((exc) => (
              <li key={exc.host}>
                <code>{exc.host}</code>
                <button
                  className="btn small"
                  onClick={() =>
                    go({ type: 'removeSiteException', host: exc.host })
                  }
                >
                  إزالة الاستثناء
                </button>
              </li>
            ))}
          </ul>

          <h2>ملفات تعريف الارتباط</h2>
          <label className="toggle-row">
            <input
              type="checkbox"
              checked={p.thirdPartyCookies}
              onChange={(e) =>
                go({
                  type: 'setThirdPartyCookies',
                  enabled: e.target.checked,
                })
              }
            />
            <span>
              حجب ملفات تعريف الارتباط من طرف ثالث (يمنع تتبّعك بين المواقع).
            </span>
          </label>

          <h2>مسح بيانات المواقع</h2>
          <p className="privacy-note">
            التخزين في الذاكرة فقط: لا محفوظات دائمة ولا كلمات مرور محفوظة.
            ملفات تعريف الارتباط تبقى أثناء التشغيل ويمكن مسحها هنا.
          </p>
          <div className="btn-row">
            <button
              className="btn"
              onClick={() => {
                go({ type: 'clearBrowsingData' })
                setClearNote('تم مسح كل ملفات تعريف الارتباط.')
              }}
            >
              مسح كل بيانات التصفح
            </button>
            {p.activeSite && (
              <button
                className="btn"
                onClick={() => {
                  go({ type: 'clearSiteData', host: p.activeSite })
                  setClearNote(`تم مسح بيانات ${p.activeSite}.`)
                }}
              >
                مسح بيانات الموقع الحالي ({p.activeSite})
              </button>
            )}
          </div>
          {clearNote && <p className="note">{clearNote}</p>}
        </section>
      )}

      {section === 'bookmarks' && (
        <section>
          <h2>المفضلة ({state.bookmarks.length})</h2>
          <input
            className="search-input"
            type="text"
            placeholder="ابحث في المفضلة…"
            aria-label="بحث في المفضلة"
            value={bookmarkQuery}
            onChange={(e) => setBookmarkQuery(e.target.value)}
          />
          {filteredBookmarks.length === 0 && (
            <p className="privacy-note">
              لا إشارات مرجعية. أضفها بزر النجمة في شريط الأدوات أو Ctrl+D.
            </p>
          )}
          <ul className="exceptions">
            {filteredBookmarks.map((bm) => (
              <li key={bm.id} className="bookmark-row">
                <input
                  className="title-input"
                  value={bm.title}
                  aria-label="اسم الإشارة"
                  onChange={(e) => {
                    // Local edit; saved on blur via updateBookmark below.
                    bm.title = e.target.value
                  }}
                  onBlur={() =>
                    go({
                      type: 'updateBookmark',
                      id: bm.id,
                      title: bm.title,
                      url: bm.url,
                    })
                  }
                />
                <span className="bm-url">{bm.url}</span>
                <button
                  className="btn small"
                  onClick={() => go({ type: 'removeBookmark', id: bm.id })}
                >
                  حذف
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {section === 'history' && (
        <section>
          <h2>السجل</h2>
          <label className="toggle-row">
            <input
              type="checkbox"
              checked={state.httpsOnly}
              onChange={(e) =>
                go({ type: 'setHttpsOnly', enabled: e.target.checked })
              }
            />
            <span>
              وضع HTTPS-Only: ترقية أي موقع يفتح بـ http:// إلى https://
              تلقائياً (تُستثنى العناوين المحلية مثل localhost).
            </span>
          </label>
          <label className="toggle-row">
            <input
              type="checkbox"
              checked={state.historyEnabled}
              onChange={(e) =>
                go({ type: 'setHistoryEnabled', enabled: e.target.checked })
              }
            />
            <span>
              تسجيل صفحات التصفح (العناوين فقط — لا نماذج ولا محتوى صفحات).
              التبويبات الخاصة لا تُسجَّل أبداً.
            </span>
          </label>
          <label className="toggle-row">
            <span>مدة الاحتفاظ:</span>
            <select
              value={state.retentionDays}
              onChange={(e) =>
                go({ type: 'setRetentionDays', days: Number(e.target.value) })
              }
            >
              <option value={7}>7 أيام</option>
              <option value={30}>30 يوماً</option>
              <option value={90}>90 يوماً</option>
              <option value={0}>دائماً (لا حذف تلقائي)</option>
            </select>
          </label>

          <div className="btn-row">
            <input
              className="search-input"
              type="text"
              placeholder="ابحث في السجل…"
              aria-label="بحث في السجل"
              value={historyQuery}
              onChange={(e) => setHistoryQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') runHistorySearch(historyQuery)
              }}
            />
            <button className="btn" onClick={() => runHistorySearch(historyQuery)}>
              بحث
            </button>
          </div>

          <ul className="exceptions">
            {historyRows.map((row) => (
              <li key={row.id}>
                <span>{row.title || row.url}</span>
                <div className="list-url">{row.url}</div>
              </li>
            ))}
          </ul>

          <h3>مسح السجل</h3>
          <div className="btn-row">
            <button
              className="btn"
              onClick={() => {
                go({ type: 'clearHistory', days: 0 })
                setHistoryRows([])
                setClearNote('تم مسح السجل بالكامل.')
              }}
            >
              مسح السجل بالكامل
            </button>
            <button
              className="btn"
              onClick={() => {
                go({ type: 'clearHistory', days: 7 })
                runHistorySearch(historyQuery)
                setClearNote('تم حذف سجل الأسبوع الأخير وما قبله.')
              }}
            >
              حذف آخر 7 أيام (وما قبله)
            </button>
            <button
              className="btn"
              onClick={() => {
                go({ type: 'clearHistory', days: 30 })
                runHistorySearch(historyQuery)
                setClearNote('تم حذف سجل آخر 30 يوماً (وما قبله).')
              }}
            >
              حذف آخر 30 يوماً (وما قبله)
            </button>
          </div>
        </section>
      )}

      {section === 'passwords' && (
        <section>
          <h2>كلمات المرور المحفوظة</h2>
          <p className="privacy-note">
            محلي 100% — مشفّرة بـ DPAPI بمفتاح حساب ويندوز على هذا الجهاز فقط.
            لا شيء يُرسل لأي سيرفر.
          </p>
          {pwNote && <p className="note">{pwNote}</p>}
          {pwRows.length === 0 ? (
            <p className="note">لا كلمات مرور محفوظة بعد — سأظهر زر «حفظ» تلقائياً بعد تسجيل الدخول لأي موقع.</p>
          ) : (
            <ul className="lists">
              {pwRows.map((row) => (
                <li key={row.id} className="bookmark-row">
                  <div>
                    <div>{row.origin}</div>
                    <div className="list-url">{row.username || 'بدون اسم مستخدم'}</div>
                  </div>
                  <div className="btn-row">
                    <button
                      className="btn small"
                      onClick={() => {
                        void send({ type: 'pwDelete', id: row.id }).then(loadPw)
                        setPwNote('تم حذف كلمة المرور.')
                      }}
                    >
                      حذف
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {pwRows.length > 0 && (
            <div className="btn-row" style={{ marginTop: 12 }}>
              <button
                className="btn"
                onClick={() => {
                  void send({ type: 'pwClearAll' }).then(() => {
                    loadPw()
                    setPwNote('تم حذف كل كلمات المرور المحفوظة.')
                  })
                }}
              >
                حذف الكل
              </button>
            </div>
          )}
        </section>
      )}

      {section === 'extensions' && (
        <section>
          <h2>الإضافات (سكربتات المستخدم)</h2>
          <p className="privacy-note">
            نظام سكربتات مستخدم بأسلوب Tampermonkey — JS تعمل في سياق الصفحة على
            المواقع المطابقة. ملاحظة: إضافات Chrome Store الكاملة غير مدعومة في
            CEF؛ هذا البديل يغطي أغلب حالات التعديل.
          </p>
          {scripts.length === 0 ? (
            <p className="note">لا سكربتات مثبتة.</p>
          ) : (
            <ul className="lists">
              {scripts.map((sc) => (
                <li key={sc.id} className="bookmark-row">
                  <div>
                    <div>{sc.name} {sc.enabled ? '' : <em>(معطّل)</em>}</div>
                    <div className="list-url">{sc.matches}</div>
                  </div>
                  <div className="btn-row">
                    <button
                      className="btn small"
                      onClick={() =>
                        void send({ type: 'usToggle', id: sc.id, enabled: !sc.enabled }).then(loadScripts)
                      }
                    >
                      {sc.enabled ? 'تعطيل' : 'تفعيل'}
                    </button>
                    <button
                      className="btn small"
                      onClick={() => void send({ type: 'usRemove', id: sc.id }).then(loadScripts)}
                    >
                      حذف
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <h3>إضافة سكربت جديد</h3>
          <div className="btn-row" style={{ gap: 8 }}>
            <input
              type="text"
              placeholder="اسم السكربت"
              value={usName}
              onChange={(e) => setUsName(e.target.value)}
              style={{ minWidth: 180 }}
            />
            <input
              type="text"
              placeholder="المواقع المطابقة (مثال: *.example.com)"
              value={usMatches}
              onChange={(e) => setUsMatches(e.target.value)}
              style={{ minWidth: 240 }}
              dir="ltr"
            />
          </div>
          <textarea
            placeholder="// كود JS — يعمل عند تحميل الصفحة"
            value={usCode}
            onChange={(e) => setUsCode(e.target.value)}
            style={{
              width: '100%', minHeight: 140, marginTop: 8,
              background: 'var(--bg)', color: 'var(--text)',
              border: '1px solid var(--border)', borderRadius: 8,
              padding: 10, fontFamily: 'monospace', fontSize: 12,
              direction: 'ltr', textAlign: 'left',
            }}
            dir="ltr"
          />
          {usNote && <p className="note">{usNote}</p>}
          <div className="btn-row" style={{ marginTop: 8 }}>
            <button
              className="btn"
              onClick={() => {
                if (!usName.trim() || !usMatches.trim() || !usCode.trim()) {
                  setUsNote('املأ الاسم والمواقع والكود.')
                  return
                }
                void send({ type: 'usAdd', name: usName.trim(), matches: usMatches.trim(), code: usCode })
                  .then(() => { loadScripts(); setUsName(''); setUsMatches(''); setUsCode(''); setUsNote('تم تثبيت السكربت.') })
                  .catch(() => setUsNote('فشل التثبيت.'))
              }}
            >
              تثبيت السكربت
            </button>
          </div>
        </section>
      )}

      {section === 'about' && (
        <section>
          <h2>حول DASK Browser</h2>
          <p className="privacy-note">
            DASK Browser الإصدار 1.1.0 — متصفح ويب Windows أصلي على محرك
            Chromium المضمن عبر CEF (Chromium 158.0.8127.89).
          </p>
          <div className="btn-row" style={{ marginTop: 10 }}>
            <button
              className="btn"
              onClick={() => {
                setUpdateNote('جاري الفحص…')
                void send({ type: 'checkUpdate' }).then(() => {
                  setTimeout(() => {
                    setUpdateNote(
                      state?.update?.available
                        ? 'إصدار جديد متاح: ' + state.update.version + ' — سيتوفر زر التحديث في شريط الأدوات.'
                        : 'أنت تستخدم أحدث إصدار.',
                    )
                  }, 1500)
                })
              }}
            >
              تحقق من وجود تحديث
            </button>
            {updateNote && <span className="note" style={{ alignSelf: 'center' }}>{updateNote}</span>}
          </div>
          <p className="privacy-note">
            الترخيص: كود المشروع يتبع ملف LICENSE؛ CEF وChromium مرخصان BSD؛
            EasyList وEasyPrivacy (GPLv3) وPhishing Army (CC0) تُستخدم
            كبيانات فقط؛ التفاصيل الكاملة في THIRD_PARTY_NOTICES.md المرفق
            مع الحزمة.
          </p>
          <p className="privacy-note">
            الخصوصية: كل البيانات محلية — لا تتبّع، لا رفع، لا كلمات مرور
            محفوظة، وقاعدة البيانات في مجلد ملفك الشخصي فقط.
          </p>

          <h3>اختصارات لوحة المفاتيح</h3>
          <div className="shortcut-card">
            {[['Ctrl+T', 'تبويب جديد'], ['Ctrl+W', 'إغلاق التبويب'],
              ['Ctrl+Tab', 'التبويب التالي'], ['Ctrl+Shift+Tab', 'التبويب السابق'],
              ['Ctrl+N', 'نافذة جديدة'], ['Ctrl+Shift+N', 'نافذة خاصة'],
              ['Ctrl+L', 'شريط العنوان'], ['Ctrl+D', 'إضافة للمفضلة'],
              ['Ctrl+J', 'التنزيلات'], ['Ctrl+F', 'بحث في الصفحة'],
              ['Ctrl+U', 'عرض المصدر'], ['Ctrl+R', 'تحديث'],
              ['F11', 'ملء الشاشة'], ['Alt+← / Alt+→', 'رجوع / تقدم'],
            ].map(([k, label]) => (
              <div className="shortcut-row" key={k}>
                <kbd>{k}</kbd>
                <span>{label}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {section === 'downloads' && (
        <section>
          <h2>التنزيلات</h2>
          <button className="btn" onClick={() => go({ type: 'openDownloadsFolder' })}>
            فتح مجلد التنزيلات
          </button>
          {state.downloads.length === 0 && (
            <p className="privacy-note">لا تنزيلات بعد.</p>
          )}
          <ul className="exceptions">
            {state.downloads.map((dl) => (
              <li key={dl.id || dl.filename}>
                <strong>{dl.filename}</strong>
                {dl.risky && (
                  <span className="note warn"> — ⚠ ملف تنفيذي/سكربت: قد يشغّل كوداً على جهازك</span>
                )}
                {confirmOpen === dl.id && (
                  <p className="note warn">
                    هل تريد فتح هذا الملف فعلاً؟ الملفات التنفيذية قد تكون خطرة.
                    <button
                      className="btn small"
                      style={{ marginRight: 8 }}
                      onClick={() => {
                        setConfirmOpen(null)
                        go({ type: 'openDownload', id: dl.id })
                      }}
                    >
                      نعم، افتح
                    </button>
                    <button
                      className="btn small"
                      onClick={() => setConfirmOpen(null)}
                    >
                      إلغاء
                    </button>
                  </p>
                )}
                {dl.total > 0 && dl.state === 0 && (
                  <span>
                    {' '}
                    —{' '}
                    {Math.round((dl.received / dl.total) * 100)}%
                  </span>
                )}
                {dl.state === 1 && <span> — مكتمل</span>}
                {dl.state === 2 && <span> — أُلغي</span>}
                {dl.state === 3 && <span> — فشل</span>}
                <div className="list-url">{dl.url}</div>
                <div className="btn-row">
                  {dl.state === 1 && (
                    <button
                      className="btn small"
                      onClick={() => {
                        // Executable/script files require an explicit
                        // confirmation before they are opened (Phase 5).
                        if (dl.risky && confirmOpen !== dl.id) {
                          setConfirmOpen(dl.id)
                          return
                        }
                        setConfirmOpen(null)
                        go({ type: 'openDownload', id: dl.id })
                      }}
                    >
                      فتح الملف
                    </button>
                  )}
                  {dl.state === 0 && (
                    <button
                      className="btn small"
                      onClick={() => go({ type: 'cancelDownload', id: dl.id })}
                    >
                      إلغاء
                    </button>
                  )}
                  <button
                    className="btn small"
                    onClick={() => go({ type: 'removeDownload', id: dl.id })}
                  >
                    إزالة من القائمة
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
