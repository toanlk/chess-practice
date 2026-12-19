'use strict';

const Account = (() => {
  const dialog = document.querySelector('#account');
  const title = document.querySelector('#account-title');
  const status = document.querySelector('#account-status');
  const authForm = document.querySelector('#account-auth');
  const authSubmit = document.querySelector('#account-auth-submit');
  const email = document.querySelector('#account-email');
  const password = document.querySelector('#account-password');
  const passwordField = document.querySelector('#account-password-field');
  const profileForm = document.querySelector('#account-profile');
  const signedInEmail = document.querySelector('#account-signed-in-email');
  const name = document.querySelector('#account-name');
  const connection = document.querySelector('#account-connection');
  const save = document.querySelector('#account-save');
  const signOutButton = document.querySelector('#account-sign-out');
  const modeButtons = [...authForm.querySelectorAll('[data-account-mode]')];

  const labels = { login: 'Đăng nhập', register: 'Tạo tài khoản', reset: 'Gửi liên kết đặt lại mật khẩu' };
  const errors = {
    'auth/invalid-email': 'Địa chỉ email không hợp lệ.',
    'auth/invalid-credential': 'Email hoặc mật khẩu không đúng.',
    'auth/user-not-found': 'Email hoặc mật khẩu không đúng.',
    'auth/wrong-password': 'Email hoặc mật khẩu không đúng.',
    'auth/email-already-in-use': 'Email này đã được đăng ký.',
    'auth/weak-password': 'Mật khẩu cần có ít nhất 6 ký tự.',
    'auth/password-does-not-meet-requirements': 'Mật khẩu chưa đáp ứng chính sách của ứng dụng.',
    'auth/operation-not-allowed': 'Đăng nhập bằng email chưa được bật trong Firebase.',
    'auth/too-many-requests': 'Có quá nhiều lần thử. Vui lòng thử lại sau.',
    'auth/network-request-failed': 'Không kết nối được Firebase. Hãy kiểm tra mạng và thử lại.',
  };

  let sdk;
  let auth;
  let db;
  let user = null;
  let unsubscribeProfile;
  let unsubscribeConnection;
  let nameRef;
  let mode = 'login';
  let displayName = 'Bạn';
  let connected = false;
  let saving = false;
  let authenticating = false;

  function paintProfile() {
    const heading = document.querySelector('#profile-name');
    if (heading) heading.textContent = displayName;
  }

  function setBusy(busy) {
    authenticating = busy;
    for (const control of [...authForm.elements, signOutButton]) control.disabled = busy;
    save.disabled = busy || saving || !connected;
  }

  function setMode(next) {
    mode = next;
    title.textContent = next === 'reset' ? 'Đặt lại mật khẩu' : labels[next];
    authSubmit.textContent = labels[next];
    passwordField.hidden = next === 'reset';
    password.required = next !== 'reset';
    password.minLength = next === 'register' ? 6 : 0;
    password.autocomplete = next === 'register' ? 'new-password' : 'current-password';
    password.value = '';
    modeButtons.forEach((button) => {
      button.hidden = next === 'login' ? button.dataset.accountMode === 'login' : button.dataset.accountMode !== 'login';
    });
    status.textContent = '';
  }

  function profileUnavailable() {
    status.textContent = 'Không thể tải hồ sơ Firebase. Hãy kiểm tra kết nối và quyền truy cập.';
  }

  function showUser(nextUser) {
    unsubscribeProfile?.();
    unsubscribeConnection?.();
    user = nextUser;
    const activeUser = user;
    displayName = 'Bạn';
    connected = false;
    saving = false;
    authForm.hidden = Boolean(user);
    profileForm.hidden = !user;
    setMode('login');
    paintProfile();
    if (!user) {
      if (dialog.open) email.focus();
      return;
    }

    title.textContent = 'Tài khoản';
    signedInEmail.textContent = user.email ?? '';
    name.defaultValue = displayName;
    name.value = displayName;
    connection.hidden = false;
    save.disabled = true;
    if (dialog.open) name.focus();
    nameRef = sdk.ref(db, `users/${user.uid}/profile/displayName`);
    let initializeName = true;
    unsubscribeConnection = sdk.onValue(sdk.ref(db, '.info/connected'), (snapshot) => {
      if (user !== activeUser) return;
      connected = snapshot.val() === true;
      connection.hidden = connected;
      save.disabled = authenticating || saving || !connected;
    });
    unsubscribeProfile = sdk.onValue(nameRef, (snapshot) => {
      if (user !== activeUser) return;
      const storedName = snapshot.val();
      displayName = typeof storedName === 'string' ? storedName : 'Bạn';
      if (name.value === name.defaultValue) name.value = displayName;
      name.defaultValue = displayName;
      paintProfile();
      if (!initializeName) return;
      initializeName = false;
      if (!snapshot.exists()) {
        sdk.runTransaction(nameRef, (value) => value === null ? 'Bạn' : undefined, { applyLocally: false })
          .catch(() => { if (user === activeUser) profileUnavailable(); });
      }
    }, () => { if (user === activeUser) profileUnavailable(); });
  }

  for (const button of modeButtons) {
    button.addEventListener('click', () => {
      setMode(button.dataset.accountMode);
      (email.value && mode === 'register' ? password : email).focus();
    });
  }

  authForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (authenticating || user) return;
    const address = email.value.trim();
    const resetSent = 'Nếu email đã được đăng ký, bạn sẽ nhận được liên kết đặt lại mật khẩu.';
    setBusy(true);
    status.textContent = 'Đang xử lý…';
    try {
      if (mode === 'register') await sdk.createUserWithEmailAndPassword(auth, address, password.value);
      else if (mode === 'login') await sdk.signInWithEmailAndPassword(auth, address, password.value);
      else {
        await sdk.sendPasswordResetEmail(auth, address);
        status.textContent = resetSent;
      }
    } catch (error) {
      status.textContent = mode === 'reset' && error.code === 'auth/user-not-found'
        ? resetSent
        : errors[error.code] ?? 'Không thể thực hiện yêu cầu. Vui lòng thử lại.';
    } finally {
      password.value = '';
      setBusy(false);
    }
  });

  profileForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!user || authenticating || saving || !connected) return;
    const activeUser = user;
    const value = name.value.trim();
    if (!value) {
      status.textContent = 'Hãy nhập tên hiển thị.';
      name.focus();
      return;
    }
    saving = true;
    save.disabled = true;
    name.value = value;
    status.textContent = 'Đang lưu tên…';
    try {
      await sdk.runTransaction(nameRef, () => value, { applyLocally: false });
      if (user === activeUser) status.textContent = 'Đã lưu tên hiển thị.';
    } catch {
      if (user === activeUser) status.textContent = 'Không thể lưu tên. Vui lòng thử lại.';
    } finally {
      if (user === activeUser) {
        saving = false;
        save.disabled = authenticating || !connected;
      }
    }
  });

  signOutButton.addEventListener('click', async () => {
    setBusy(true);
    status.textContent = 'Đang đăng xuất…';
    try {
      await sdk.signOut(auth);
    } catch {
      status.textContent = 'Không thể đăng xuất. Vui lòng thử lại.';
    } finally {
      setBusy(false);
      if (dialog.open && !user) email.focus();
    }
  });

  dialog.addEventListener('close', () => { password.value = ''; });

  async function connect() {
    if (!firebaseWebConfig.apiKey || !firebaseWebConfig.databaseURL || !firebaseWebConfig.projectId) {
      status.textContent = 'Tính năng tài khoản chưa được cấu hình Firebase.';
      return;
    }
    status.textContent = 'Đang kết nối Firebase…';
    try {
      const [appSdk, authSdk, databaseSdk] = await Promise.all([
        import('https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js'),
        import('https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js'),
        import('https://www.gstatic.com/firebasejs/13.5.1/firebase-database.js'),
      ]);
      sdk = { ...authSdk, ...databaseSdk };
      const app = appSdk.initializeApp(firebaseWebConfig);
      auth = sdk.getAuth(app);
      db = sdk.getDatabase(app);
      sdk.onAuthStateChanged(auth, showUser);
    } catch {
      status.textContent = 'Không thể kết nối Firebase. Hãy kiểm tra cấu hình hoặc tải lại trang.';
    }
  }

  connect();
  return {
    paintProfile,
    open: () => dialog.showModal(),
    close: () => { if (dialog.open) dialog.close(); },
  };
})();
