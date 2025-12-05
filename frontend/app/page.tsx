'use client';

import { useEffect, useState } from 'react';
import { authAPI, User } from '@/lib/api';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export default function Home() {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [agreePrivacy, setAgreePrivacy] = useState(false);
  const [agreeCookies, setAgreeCookies] = useState(false);
  const [lang, setLang] = useState<'en' | 'ru' | 'zh' | 'th' | 'ja' | 'ko' | 'es' | 'de' | 'fr'>('en');

  const t = {
    en: {
      title: 'YupMessager',
      subtitle: 'Welcome to modern messaging',
      username: 'Username',
      displayName: 'Display Name (optional)',
      email: 'Email',
      password: 'Password',
      login: 'Login',
      register: 'Register',
      switchToRegister: "Don't have an account? Register",
      switchToLogin: 'Already have an account? Login',
      loading: 'Loading...',
      consentPD: 'I accept data processing and the offer.',
      consentCookies: 'I agree to the use of cookies.',
      show: 'Show password',
      hide: 'Hide password',
    },
    ru: {
      title: 'YupMessager',
      subtitle: 'Добро пожаловать в современный мессенджер',
      username: 'Имя пользователя',
      displayName: 'Отображаемое имя (необязательно)',
      email: 'Email',
      password: 'Пароль',
      login: 'Войти',
      register: 'Зарегистрироваться',
      switchToRegister: 'Нет аккаунта? Регистрация',
      switchToLogin: 'Уже есть аккаунт? Войти',
      loading: 'Загрузка...',
      consentPD: 'Я принимаю обработку персональных данных и оферту.',
      consentCookies: 'Я согласен(на) на использование cookies.',
      show: 'Показать пароль',
      hide: 'Скрыть пароль',
    },
    zh: {
      title: 'YupMessager',
      subtitle: '欢迎使用现代通信',
      username: '用户名',
      displayName: '显示名称（可选）',
      email: '邮箱',
      password: '密码',
      login: '登录',
      register: '注册',
      switchToRegister: '还没有账号？注册',
      switchToLogin: '已有账号？登录',
      loading: '加载中...',
      consentPD: '我接受数据处理和服务条款。',
      consentCookies: '我同意使用 cookies。',
      show: '显示密码',
      hide: '隐藏密码',
    },
    th: {
      title: 'YupMessager',
      subtitle: 'ยินดีต้อนรับสู่การแชทสมัยใหม่',
      username: 'ชื่อผู้ใช้',
      displayName: 'ชื่อที่แสดง (ไม่บังคับ)',
      email: 'อีเมล',
      password: 'รหัสผ่าน',
      login: 'เข้าสู่ระบบ',
      register: 'สมัคร',
      switchToRegister: 'ยังไม่มีบัญชี? สมัคร',
      switchToLogin: 'มีบัญชีแล้ว? เข้าสู่ระบบ',
      loading: 'กำลังโหลด...',
      consentPD: 'ฉันยอมรับการประมวลผลข้อมูลส่วนบุคคลและข้อตกลง',
      consentCookies: 'ฉันยอมรับการใช้คุกกี้',
      show: 'แสดงรหัสผ่าน',
      hide: 'ซ่อนรหัสผ่าน',
    },
    ja: {
      title: 'YupMessager',
      subtitle: 'モダンなメッセージングへようこそ',
      username: 'ユーザー名',
      displayName: '表示名（任意）',
      email: 'メール',
      password: 'パスワード',
      login: 'ログイン',
      register: '登録',
      switchToRegister: 'アカウントがない？ 登録',
      switchToLogin: 'すでにアカウント？ ログイン',
      loading: '読み込み中...',
      consentPD: '個人情報の取り扱いとオファーに同意します。',
      consentCookies: 'Cookie の使用に同意します。',
      show: 'パスワードを表示',
      hide: 'パスワードを隠す',
    },
    ko: {
      title: 'YupMessager',
      subtitle: '현대적인 메신저에 오신 것을 환영합니다',
      username: '사용자명',
      displayName: '표시 이름 (선택)',
      email: '이메일',
      password: '비밀번호',
      login: '로그인',
      register: '회원가입',
      switchToRegister: '계정이 없나요? 가입',
      switchToLogin: '이미 계정이 있나요? 로그인',
      loading: '로드 중...',
      consentPD: '개인정보 처리와 약관에 동의합니다.',
      consentCookies: '쿠키 사용에 동의합니다.',
      show: '비밀번호 표시',
      hide: '비밀번호 숨기기',
    },
    es: {
      title: 'YupMessager',
      subtitle: 'Bienvenido a la mensajería moderna',
      username: 'Usuario',
      displayName: 'Nombre visible (opcional)',
      email: 'Correo',
      password: 'Contraseña',
      login: 'Entrar',
      register: 'Registrarse',
      switchToRegister: '¿No tienes cuenta? Regístrate',
      switchToLogin: '¿Ya tienes cuenta? Inicia sesión',
      loading: 'Cargando...',
      consentPD: 'Acepto el tratamiento de datos personales y la oferta.',
      consentCookies: 'Acepto el uso de cookies.',
      show: 'Mostrar contraseña',
      hide: 'Ocultar contraseña',
    },
    de: {
      title: 'YupMessager',
      subtitle: 'Willkommen beim modernen Messaging',
      username: 'Benutzername',
      displayName: 'Anzeigename (optional)',
      email: 'E-Mail',
      password: 'Passwort',
      login: 'Anmelden',
      register: 'Registrieren',
      switchToRegister: 'Noch kein Konto? Registrieren',
      switchToLogin: 'Schon ein Konto? Anmelden',
      loading: 'Lädt...',
      consentPD: 'Ich akzeptiere die Datenverarbeitung und das Angebot.',
      consentCookies: 'Ich stimme der Nutzung von Cookies zu.',
      show: 'Passwort anzeigen',
      hide: 'Passwort ausblenden',
    },
    fr: {
      title: 'YupMessager',
      subtitle: 'Bienvenue dans la messagerie moderne',
      username: "Nom d'utilisateur",
      displayName: "Nom affiché (optionnel)",
      email: 'Email',
      password: 'Mot de passe',
      login: 'Connexion',
      register: "S'inscrire",
      switchToRegister: "Pas de compte ? Inscription",
      switchToLogin: 'Déjà un compte ? Connexion',
      loading: 'Chargement...',
      consentPD: "J'accepte le traitement des données personnelles et l'offre.",
      consentCookies: "J'accepte l'utilisation des cookies.",
      show: 'Afficher le mot de passe',
      hide: 'Cacher le mot de passe',
    },
  } as const;

  const flags: { code: typeof lang; icon: string }[] = [
    { code: 'en', icon: '🇬🇧' },
    { code: 'ru', icon: '🇷🇺' },
    { code: 'zh', icon: '🇨🇳' },
    { code: 'th', icon: '🇹🇭' },
    { code: 'ja', icon: '🇯🇵' },
    { code: 'ko', icon: '🇰🇷' },
    { code: 'es', icon: '🇪🇸' },
    { code: 'de', icon: '🇩🇪' },
    { code: 'fr', icon: '🇫🇷' },
  ];
  const router = useRouter();

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) {
      router.push('/chat');
    }
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      if (isLogin) {
        await authAPI.login(email, password);
      } else {
        await authAPI.register(username, email, password, displayName || undefined);
      }
      router.push('/chat');
    } catch (err: any) {
      setError(err.response?.data?.message || 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="w-full max-w-md space-y-8 rounded-lg bg-white p-8 shadow-xl">
        <div className="flex justify-between items-start">
          <div className="text-left space-y-1">
            <img src="/logo-light.svg" alt="Yup Messenger" className="h-16 w-auto" />
            <p className="text-gray-600">{t[lang].subtitle}</p>
          </div>
          <div className="flex flex-col items-end space-y-1">
            <label className="text-xs text-gray-500">Language</label>
            <select
              value={lang}
              onChange={(e) => setLang(e.target.value as typeof lang)}
              className="border rounded px-2 py-1 text-sm"
            >
              {flags.map((f) => (
                <option key={f.code} value={f.code}>
                  {f.icon} {f.code.toUpperCase()}
                </option>
              ))}
            </select>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {!isLogin && (
            <>
              <Input
                placeholder={t[lang].username}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required={!isLogin}
              />
              <Input
                placeholder={t[lang].displayName}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </>
          )}
          <Input
            type="email"
            placeholder={t[lang].email}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <div className="relative">
            <Input
              type={showPassword ? 'text' : 'password'}
              placeholder={t[lang].password}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="pr-12"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute inset-y-0 right-3 flex items-center text-gray-500 hover:text-gray-700"
              aria-label={showPassword ? t[lang].hide : t[lang].show}
            >
              {showPassword ? '🙈' : '👁️'}
            </button>
          </div>

          <div className="space-y-2 text-sm">
            <label className="flex items-start space-x-2">
              <input
                type="checkbox"
                checked={agreePrivacy}
                onChange={(e) => setAgreePrivacy(e.target.checked)}
                required
              />
              <span>
                {t[lang].consentPD}
              </span>
            </label>
            <label className="flex items-start space-x-2">
              <input
                type="checkbox"
                checked={agreeCookies}
                onChange={(e) => setAgreeCookies(e.target.checked)}
                required
              />
              <span>{t[lang].consentCookies}</span>
            </label>
          </div>

          {error && (
            <div className="rounded-md bg-red-50 p-3 text-sm text-red-800">
              {error}
            </div>
          )}

          <Button
            type="submit"
            className="w-full"
            disabled={loading || !agreePrivacy || !agreeCookies}
          >
            {loading ? t[lang].loading : isLogin ? t[lang].login : t[lang].register}
          </Button>
        </form>

        <div className="text-center">
          <button
            onClick={() => {
              setIsLogin(!isLogin);
              setError('');
            }}
            className="text-sm text-blue-600 hover:text-blue-800"
          >
            {isLogin ? t[lang].switchToRegister : t[lang].switchToLogin}
          </button>
        </div>
      </div>
    </div>
  );
}
