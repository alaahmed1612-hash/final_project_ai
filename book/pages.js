/* ============ الدرع الرقمي – محتوى الكتاب التفاعلي ============
   الكتاب: التكنولوجيا للصف السادس الأساسي – فلسطين، الوحدة الثانية، الدرس الثالث «أمن وحماية المعلومات» ص 36–43
   المحتوى مكيّف للطالب، والتعريفات القصيرة كما في الكتاب. */
(function () {
const SHIELD = `<svg viewBox="0 0 64 72" aria-hidden="true"><defs><linearGradient id="sg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2DD4BF"/><stop offset="1" stop-color="#0E7490"/></linearGradient></defs><path d="M32 3 58 13v20c0 17-11 29-26 36C17 62 6 50 6 33V13z" fill="url(#sg)" opacity=".18" stroke="#2DD4BF" stroke-width="2.5"/><path d="M32 14 48 20v12c0 11-7 19-16 23-9-4-16-12-16-23V20z" fill="none" stroke="#2DD4BF" stroke-width="2"/><rect x="25" y="31" width="14" height="11" rx="2.5" fill="#2DD4BF"/><path d="M28 31v-4a4 4 0 018 0v4" fill="none" stroke="#2DD4BF" stroke-width="2.5"/></svg>`;
const FINGER = `<svg class="icon" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M20 50c3-6 4-12 4-18a8 8 0 0116 0c0 7-1 14-4 20"/><path d="M14 44c2-4 3-8 3-12a15 15 0 0130 0c0 4 0 8-1 12"/><path d="M31 54c2-7 3-14 3-22"/><path d="M10 34a22 22 0 0144-2"/><path d="M43 50c1-3 2-7 2-10"/></svg>`;

const HOUSE = `<svg viewBox="0 0 400 230" role="img" aria-label="رسم بيت">
<rect width="400" height="230" fill="#100E3A"/>
<path d="M60 105 200 30l140 75" fill="none" stroke="#2DD4BF" stroke-width="3"/>
<rect x="80" y="100" width="240" height="115" fill="#1D1A47" stroke="#4D4494" stroke-width="2"/>
<rect x="110" y="125" width="44" height="36" fill="#1B1650" stroke="#2DD4BF"/><path d="M132 125v36M110 143h44" stroke="#2DD4BF"/>
<rect x="250" y="140" width="40" height="75" rx="3" fill="#2B256C" stroke="#C6C0E8" stroke-width="2"/><circle cx="282" cy="180" r="3" fill="#F5C451"/>
<rect x="178" y="160" width="46" height="40" rx="4" fill="#403A80" stroke="#F5C451" stroke-width="2"/><circle cx="201" cy="180" r="8" fill="none" stroke="#F5C451" stroke-width="2"/>
<g transform="translate(120 185)"><circle r="7" fill="none" stroke="#F5C451" stroke-width="2.5"/><path d="M7 0h18M19 0v6M24 0v5" stroke="#F5C451" stroke-width="2.5"/></g>
<rect x="335" y="160" width="36" height="24" rx="3" fill="#1D1A47" stroke="#2DD4BF"/><path d="M343 160c4-10 16-10 20 0" fill="none" stroke="#2DD4BF"/><circle cx="353" cy="172" r="2" fill="#3DDC97"/>
<path d="M20 215h360" stroke="#4D4494" stroke-width="2"/></svg>`;

window.BOOK = {
  id: 'sec6',
  title: 'الدرع الرقمي',
  subtitle: 'أمن وحماية المعلومات · التكنولوجيا للصف السادس',
  signature: 'إعداد: أ. آلاء أحمد أبو عمرة · إشراف: د. سليمان حرب',
  logo: SHIELD,
  footLeft: 'الملف السري · سري للغاية',
  focusLabel: '⚑ ركّز هنا',
  doneLabel: 'أُنجزت',
  taskIcon: '◈',
  finishLabel: 'انطلق إلى المهمات ←',
  allDoneMsg: 'أتممت الملف السري كاملًا أيها العميل!',
  endHtml: `<div class="cover-in">${SHIELD.replace('<svg', '<svg class="seal"')}<div class="tag">نهاية الملف</div><p>انتهى الملف السري.<br>المهمات تنتظرك.</p></div>`,
  pages: [
  { id: 'cover', cover: true, html: `<div class="stamp-red">سري للغاية</div><div class="cover-in">${SHIELD.replace('<svg', '<svg class="seal"')}
    <div class="tag">CLASSIFIED · FILE 06-2-3</div><h1>الملف السري للتدريب</h1><div class="lsn">أمن وحماية المعلومات</div>
    <div class="agent">العميل المتدرّب: <b>{name}</b></div><div class="sign">وكالة الدرع الرقمي · التكنولوجيا للصف السادس – الوحدة الثانية</div>
    <div class="sign">إعداد: أ. آلاء أحمد أبو عمرة · إشراف: د. سليمان حرب</div></div>` },

  { id: 'p1', concept: '', kicker: 'رسالة القائد', title: 'أهلًا بك في الوكالة',
    html: `<p>الإنترنت كنز كبير؛ فيه معلومات <span class="em">مفيدة</span>، وفيه معلومات <span class="em">مضلِّلة</span> وأخرى <span class="em">مشبوهة</span>. مهمتك في هذا الملف أن تتعلم كيف تحمي معلوماتك ومعلومات أسرتك، وتستخدم الأجهزة والإنترنت بأمان.</p>
    <div class="box gold"><h4>عند نهاية الملف ستستطيع أن:</h4>اضغط على كل هدف لتفعيله.</div>`,
    task: { type: 'tap', items: [
      { label: '① أميّز المعلومات الخاصة', reveal: 'ما يجب كتمانه وما يمكن مشاركته.' },
      { label: '② أشرح خطوات الأمن الثلاث', reveal: 'تحديد الهوية، المصادقة، نطاق الصلاحيات.' },
      { label: '③ أصنّف وسائل التحقق', reveal: 'شيء أعرفه، شيء أملكه، شيء أتصف به.' },
      { label: '④ أصنع كلمة مرور محصّنة', reveal: 'سهلة التذكر وصعبة التخمين.' },
      { label: '⑤ أدير كلمات مروري', reveal: 'بخمس قواعد ذهبية.' },
      { label: '⑥ أتصفح الإنترنت بأمان', reveal: 'وأعرف ماذا أفعل مع الرسائل المزعجة.' } ], okMsg: 'الأهداف مفعّلة. لنبدأ التدريب!' } },

  { id: 'p2', concept: 'C1', kicker: 'المهمة 1 · الخصوصية', title: 'ما الذي نكتمه؟',
    html: `<p>في بيتك أشياء لا تخبر بها الغرباء أبدًا، مثل <b>أماكن الأبواب</b> و<b>مكان المفاتيح</b>. كذلك على الحاسوب والإنترنت: بياناتك الشخصية <span class="em">خاصة</span>.</p>`,
    task: { type: 'hotspots', q: 'افحص البيت: اضغط على النقاط لتعرف لماذا نكتم كل منها.', svg: HOUSE,
      items: [
        { x: 75, y: 76, label: 'الباب الخلفي', reveal: 'معرفة الغريب لأماكن الأبواب تسهّل دخوله البيت.' },
        { x: 30, y: 80, label: 'مكان المفاتيح', reveal: 'من يعرف مكان المفاتيح يستطيع فتح البيت.' },
        { x: 50, y: 70, label: 'الخزنة', reveal: 'الأشياء الثمينة والوثائق مثل جواز السفر تبقى سرًا.' },
        { x: 88, y: 66, label: 'كلمة سر الإنترنت', reveal: 'كلمة سر شبكة البيت لا نعطيها لمن لا نعرفه.' } ] } },

  { id: 'p3', concept: 'C1', kicker: 'المهمة 1 · الخصوصية', title: 'خاص… أم يمكن مشاركته؟',
    html: `<div class="box warn"><h4>قاعدة العميل</h4>لا تشارك معلوماتك الخاصة مع الغرباء على الإنترنت، و<b>استشر ولي أمرك</b> قبل نشر أي معلومة.</div>`,
    task: { type: 'sort', q: 'اسحب كل بطاقة إلى مكانها (أو اضغط البطاقة ثم السلة).', bins: ['🔒 خاص: أكتمه', '✓ يمكن مشاركته'],
      items: [['رقم هاتف المنزل', 0], ['رقم جواز السفر', 0], ['عنوان البيت', 0], ['كلمة مرور بريدي', 0], ['صور عائلتي', 0], ['لوني المفضل', 1], ['هوايتي الرسم', 1], ['اسم كتابي المفضل', 1]],
      hint: 'اسأل نفسك: هل يستطيع غريب أن يؤذيني بهذه المعلومة؟' } },

  { id: 'p4', concept: 'C2', kicker: 'المهمة 2 · بوابة الدخول', title: 'كيف نحافظ على الخصوصية عند الدخول إلى أنظمة المعلومات؟',
    html: `<p>أي نظام معلومات آمن (بريد، حساب بنك، منصة المدرسة) يحرسه <b>ثلاثة أقفال</b> بالترتيب:</p>`,
    task: { type: 'tap', q: 'افتح الأقفال الثلاثة بالترتيب:', items: [
      { label: '🔐 القفل 1: تحديد الهوية', reveal: 'كتابة اسم المستخدم، وهو اسم فريد (مميّز) يحدد هوية صاحبه.' },
      { label: '🔐 القفل 2: المصادقة على الهوية', reveal: 'كلمة مرور تُستخدم للتأكد من هوية الشخص المستخدم، وهي إجراء أولي للسماح بالدخول.' },
      { label: '🔐 القفل 3: نطاق الصلاحيات', reveal: 'تحديد ما يُسمح لك فعله بعد الدخول إلى موارد النظام: قراءة فقط، أو تعديل، أو حذف.' } ], okMsg: 'فُتحت البوابة! تذكّر: من أنت ← أثبت ذلك ← ماذا يُسمح لك.' } },

  { id: 'p5', concept: 'C2', kicker: 'المهمة 2 · الصلاحيات', title: 'من يستطيع أن يفعل ماذا؟',
    html: `<p>في نظام علامات المدرسة دخل الجميع بنجاح، لكن <b>الصلاحيات</b> مختلفة. بعض الملفات تكون متاحة لمجموعة محددة فقط.</p>`,
    task: { type: 'sort', q: 'صنّف كل عملية حسب الصلاحية التي تحتاجها:', bins: ['👁 قراءة فقط', '✎ تعديل', '🗑 حذف'],
      items: [['الطالب يشاهد علاماته', 0], ['ولي الأمر يطّلع على علامات ابنه', 0], ['المعلم يُدخل علامة الاختبار', 1], ['المعلم يصحّح علامة خاطئة', 1], ['مدير النظام يحذف حسابًا قديمًا', 2], ['مدير النظام يحذف ملفًا مكررًا', 2]],
      hint: 'هل العملية تغيّر شيئًا؟ تمسحه؟ أم تكتفي بالنظر؟' } },

  { id: 'p6a', concept: 'C2', kicker: 'نشاط 1:3:2 · التعريف بالهوية', title: 'خوارزمية الأقفال الثلاثة',
    html: `<p>كل دخول آمن يمر بثلاث خطوات مرتبة: نُعرّف بأنفسنا، ثم نثبت هويتنا، ثم نصل فقط إلى ما هو مسموح لنا.</p>
    <table class="mini-tbl"><tr><th>الحدث</th><th>الخطوة 1</th><th>الخطوة 2</th><th>الخطوة 3</th></tr>
    <tr><td>سحب نقود من الحساب البنكي</td><td>إدخال البطاقة</td><td>الرقم السري</td><td>السحب حتى حدّ معيّن</td></tr></table>
    <div class="box info"><h4>مثال سريع</h4>سحب نقود من البنك: إدخال البطاقة، ثم الرقم السري، ثم السحب حتى حدّ معيّن.</div>`,
    task: { type: 'order', q: 'رتّب خطوات فتح البريد الإلكتروني:', items: ['كتابة عنوان البريد (تحديد الهوية)', 'كتابة كلمة المرور (المصادقة)', 'قراءة الرسائل المسموح بها (الصلاحيات)'] } },

  { id: 'p6b', concept: 'C2', kicker: 'نشاط 1:3:2 · التعريف بالهوية', title: 'أين تُطلب هويتك؟',
    html: `<p>تذكّر الأقفال الثلاثة: <b>تحديد الهوية</b>، ثم <b>المصادقة</b>، ثم <b>الصلاحيات</b>.</p>
    <div class="box gold"><h4>فكّر حولك</h4>أين يطلبون منك إثبات من أنت قبل أن يسمحوا لك بالدخول أو الاستخدام؟</div>`,
    task: { type: 'text', key: 'places', q: 'اكتب ثلاثة أماكن يُطلب منك فيها التعريف بهويتك:', placeholder: 'مثلًا: منصة المدرسة، …', min: 12 } },

  { id: 'p7', concept: 'C3', kicker: 'المهمة 3 · التحقق من الهوية', title: 'من أنت؟ أثبت ذلك!',
    html: `<p>وسائل التحقق من الهوية <b>ثلاثة أنواع</b>:</p><ol class="steps"><li><span><b>شيء يعرفه المستخدم:</b> كلمة المرور، الرقم السري.</span></li><li><span><b>شيء يملكه المستخدم:</b> البطاقة.</span></li><li><span><b>شيء يتصف به المستخدم (الصفات الحيوية):</b> البصمة الصوتية، بصمة العين، بصمة الإصبع، التعرّف على الوجه.</span></li></ol>`,
    task: { type: 'sort', q: 'ضع كل وسيلة في خزانتها:', bins: ['🧠 أعرفه', '💳 أملكه', '🧬 أتصف به'],
      items: [['كلمة المرور', 0], ['الرقم السري', 0], ['بطاقة الصراف', 1], ['بطاقة دخول المدرسة', 1], ['بصمة الإصبع', 2], ['بصمة العين', 2], ['التعرّف على الوجه', 2], ['البصمة الصوتية', 2]] } },

  { id: 'p8', concept: 'C3', kicker: 'المهمة 3 · الصفات الحيوية', title: 'ماسح البصمة',
    html: `<p>الصفات الحيوية لا تُنسى ولا تُفقد بسهولة، لأنها جزء منك. لهذا تستخدمها الهواتف والمطارات والبنوك.</p>
    <div class="box info"><h4>هل تعلم؟</h4>يمكن دمج نوعين معًا لحماية أقوى: بصمة الإصبع <b>ثم</b> رمز سري.</div>`,
    task: { type: 'hold', q: 'ضع إصبعك على الماسح واضغط مطوّلًا حتى يكتمل الفحص:', icon: FINGER, label: 'اضغط مطوّلًا', okLabel: 'هوية مؤكدة ✓', ms: 1700, okMsg: 'تم التحقق: هذه وسيلة من نوع «شيء أتصف به».' } },

  { id: 'p9a', concept: 'C4', kicker: 'المهمة 4 · كلمات المرور', title: 'افتح يا سمسم!',
    html: `<p>في قصة <b>علي بابا والأربعين حرامي</b> كانت المغارة تُفتح بعبارة سرية. إنها أقدم «كلمة مرور» نعرفها في الحكايات!</p>
    <div class="box gold"><h4>درس العميل</h4>حين يعرف الآخرون العبارة السرية، لا تعود سرًا ولا تحمي شيئًا.</div>`,
    task: { type: 'choice', q: 'ما «كلمة المرور» التي فتحت المغارة في القصة؟', options: ['افتح يا سمسم', 'اذهب يا باب', 'أنا علي بابا', 'مرحبًا يا مغارة'], answer: 0, explain: 'صحيح! وحين عرفها الآخرون لم تعد سرًا… وهذا درس مهم.' } },

  { id: 'p9b', concept: 'C4', kicker: 'المهمة 4 · كلمات المرور', title: 'جدار الكلمات الضعيفة',
    html: `<div class="box gold"><h4>هل تعلم؟</h4>في مقال نُشر عام 2011 درس باحث كلمات مرور أكثر من 6 ملايين مستخدم، فوجد أن أكثرها شيوعًا: <span class="code">password</span> <span class="code">123456</span> <span class="code">12345678</span> <span class="code">1234</span> <span class="code">qwerty</span>، وكلها سهلة التخمين.</div>`,
    task: { type: 'tap', q: 'حطّم جدار الكلمات الضعيفة (اضغط كل كلمة):', items: [
        { label: '<span class="code">123456</span>', reveal: 'أرقام متتالية: تُخمَّن في ثانية.' },
        { label: '<span class="code">password</span>', reveal: 'تعني «كلمة المرور» نفسها!' },
        { label: '<span class="code">qwerty</span>', reveal: 'أول حروف لوحة المفاتيح بالترتيب.' },
        { label: '<span class="code">1234</span>', reveal: 'قصيرة جدًا ومتتالية.' } ], okMsg: 'حطّمت الجدار! لا تستخدم مثل هذه الكلمات أبدًا.' } },

  { id: 'p10', concept: 'C4', kicker: 'المهمة 4 · إدارة كلمة المرور', title: 'القواعد الخمس للعميل',
    task: { type: 'flip', q: 'اقلب البطاقات الخمس:', cards: [
      { front: 'القاعدة 1', back: 'اختر كلمة <b>صعبة التخمين</b>: طويلة ومعقّدة.' },
      { front: 'القاعدة 2', back: '<b>لا تكرّر</b> كلمة المرور نفسها في أكثر من موقع.' },
      { front: 'القاعدة 3', back: '<b>لا تكشفها لأحد</b>، وإن شاركتها اضطرارًا فغيّرها فورًا.' },
      { front: 'القاعدة 4', back: '<b>لا تكتبها</b> على ورقة متروكة أو في مكان ظاهر.' },
      { front: 'القاعدة 5', back: '<b>غيّرها بانتظام</b>.' } ] } },

  { id: 'p11', concept: 'C5', kicker: 'نشاط 4:3:2 · اختيار كلمة المرور', title: 'مصنع كلمات السر',
    html: `<p>اختر <b>جملة سهلة التذكر</b>، وخذ منها الحروف الأولى، وأضف أرقامًا ورموزًا.</p>
    <div class="box info"><h4>مثال الكتاب</h4><span class="code">My brother was born at Hospital Nablus at 6:30 pm</span><br>(وُلد أخي في مستشفى نابلس الساعة 6:30 مساءً) ← كلمة المرور: <span class="code">pm6:30@NH@Mbwb</span></div>
    <div class="box warn"><h4>تنبيه أمني</h4>هذا مصنع تدريبي: ما تكتبه هنا <b>لا يُحفظ ولا يُرسل</b> لأي مكان. لا تكتب كلمة مرورك الحقيقية.</div>`,
    task: { type: 'pwfactory', q: 'اكتب جملة بالحروف الإنجليزية، ثم أضف رقمًا ورمزًا حتى يصبح الدرع «محصّنًا»:' } },

  { id: 'p12', concept: 'C4', kicker: 'نشاط 2:3:2 + 3:3:2', title: 'حساب آمن في المختبر',
    html: `<p>محاكاة لإنشاء حساب بريد إلكتروني بكلمة مرور محصّنة. النظام يرفض الكلمات الشائعة ويقيس القوة.</p>
    <div class="box gold"><h4>طرق تحقق حديثة</h4>رمز يصل إلى الهاتف، تطبيق مصادقة، بصمة، تعرّف على الوجه. أقوى حماية عندما ندمج <b>نوعين</b>.</div>`,
    task: { type: 'signup', q: 'أنشئ الحساب التدريبي (لا يُحفظ شيء):' } },

  { id: 'p13', concept: 'C6', kicker: 'المهمة 5 · تصفّح بأمان', title: 'صندوق البريد المشبوه',
    html: `<ul><li>ابتعد عن المواقع المشبوهة.</li><li>لا تنشر ولا ترسل محتوى مسيئًا.</li><li>لا ترد على الرسائل المزعجة، و<b>أخبر والديك فورًا</b>.</li><li>لا تنشر معلومات خاصة عنك أو عن أسرتك.</li></ul>`,
    task: { type: 'sort', q: 'افرز الرسائل والتصرفات:', bins: ['✓ آمن', '✗ خطر: أتجاهل وأخبر والديّ'],
      items: [['رسالة من معلمك على منصة المدرسة', 0], ['استشارة الوالدين قبل دخول موقع جديد', 0], ['تثبيت برنامج مكافحة الفيروسات', 0],
        ['«ربحت هاتفًا! أرسل عنوانك»', 1], ['غريب في لعبة يطلب صورتك', 1], ['«جهازك مصاب! أدخل كلمة مرورك»', 1], ['مهاجمة الآخرين في غرف الدردشة', 1]],
      hint: 'علامات الخطر: جائزة بلا مسابقة، استعجال، طلب معلومات خاصة، إساءة.' } },

  { id: 'p14', concept: '', kicker: 'ملخص الملف', title: 'خريطة العميل',
    html: `<p>راجع خريطة المفاهيم الستة قبل الانطلاق إلى المهمات:</p>`,
    task: { type: 'tap', items: [
      { label: 'C1 · الخصوصية', reveal: 'أكتم معلوماتي الخاصة، وأستشير ولي أمري.' },
      { label: 'C2 · الأقفال الثلاثة', reveal: 'تحديد الهوية ← المصادقة ← الصلاحيات.' },
      { label: 'C3 · وسائل التحقق', reveal: 'أعرفه · أملكه · أتصف به.' },
      { label: 'C4 · إدارة كلمة المرور', reveal: 'خمس قواعد، وكلمة مختلفة لكل موقع.' },
      { label: 'C5 · طريقة الجملة', reveal: 'حروف أولى + أرقام + رموز.' },
      { label: 'C6 · التصفح الآمن', reveal: 'لا أرد على المزعج، وأخبر والديّ.' } ], okMsg: 'خريطتك مكتملة. اضغط «انطلق إلى المهمات».' } }
  ],

  custom: {
    pwfactory(box, t, done, fail, already, c) {
      box.insertAdjacentHTML('beforeend', `<div class="task-q"><span class="ti">◈</span><span>${t.q}</span></div><div class="pwlab">
        <input id="pwS" dir="ltr" autocomplete="off" spellcheck="false" placeholder="I love the sea of Gaza in 2026" aria-label="الجملة">
        <div class="letters" id="pwL" aria-label="الحروف الأولى"></div>
        <div class="row"><input id="pwN" dir="ltr" inputmode="numeric" maxlength="6" placeholder="رقم مثل 2026" style="flex:1" aria-label="رقم"><input id="pwY" dir="ltr" maxlength="4" placeholder="رمز مثل # أو @" style="flex:1" aria-label="رمز"></div>
        <div class="pw-out" id="pwO">—</div><div class="shield-meter"><svg viewBox="0 0 54 62"><path d="M27 2 52 11v17c0 15-10 26-25 32C12 54 2 43 2 28V11z" fill="#100E3A" stroke="#4D4494" stroke-width="2"/><clipPath id="sc"><path d="M27 2 52 11v17c0 15-10 26-25 32C12 54 2 43 2 28V11z"/></clipPath><rect id="pwF" clip-path="url(#sc)" x="0" y="62" width="54" height="62" fill="#FF5D73"/></svg><div><div class="lvl" id="pwT">بانتظار جملتك…</div><div style="font-size:13px;color:#C6C0E8" id="pwH"></div></div></div></div>`);
      const S = box.querySelector('#pwS'), N = box.querySelector('#pwN'), Y = box.querySelector('#pwY');
      const upd = () => {
        const words = S.value.trim().split(/\s+/).filter(w => /^[A-Za-z0-9]/.test(w));
        box.querySelector('#pwL').innerHTML = words.map(w => `<span>${c.esc(w[0])}</span>`).join('');
        const pw = words.map(w => w[0]).join('') + N.value.trim() + Y.value.trim(); box.querySelector('#pwO').textContent = pw || '—';
        const r = window.pwStrength(pw); const F = box.querySelector('#pwF');
        F.setAttribute('y', 62 - 62 * r.score / 5); F.setAttribute('fill', r.color);
        box.querySelector('#pwT').textContent = r.label; box.querySelector('#pwT').style.color = r.color; box.querySelector('#pwH').textContent = r.tip;
        if (r.score >= 5 && words.length >= 5) { done(); }
      };
      [S, N, Y].forEach(i => i.addEventListener('input', upd));
      if (already) { box.querySelector('#pwT').textContent = 'أنجزت هذه المهمة سابقًا ✓'; done(); }
    },
    signup(box, t, done, fail, already) {
      box.insertAdjacentHTML('beforeend', `<div class="task-q"><span class="ti">◈</span><span>${t.q}</span></div><div class="pwlab">
        <input id="suU" dir="ltr" autocomplete="off" placeholder="اسم المستخدم مثل agent.sara" aria-label="اسم المستخدم">
        <input id="suP" dir="ltr" type="text" autocomplete="off" spellcheck="false" placeholder="كلمة مرور تدريبية" aria-label="كلمة مرور تدريبية">
        <label class="row" style="font-size:14px"><input type="checkbox" id="su2" style="width:auto"> تفعيل التحقق بخطوتين (رمز يصل للهاتف)</label>
        <div class="pw-out" id="suO" style="font-size:15px;letter-spacing:0;direction:rtl;font-family:inherit">أكمل البيانات…</div>
        <button class="btn primary" id="suB">إنشاء الحساب التدريبي</button></div>`);
      const U = box.querySelector('#suU'), P = box.querySelector('#suP'), O = box.querySelector('#suO'), C2 = box.querySelector('#su2');
      const live = () => { const r = window.pwStrength(P.value); O.innerHTML = `القوة: <b style="color:${r.color}">${r.label}</b> · ${r.tip}`; };
      P.addEventListener('input', live);
      box.querySelector('#suB').onclick = () => {
        const r = window.pwStrength(P.value);
        if (U.value.trim().length < 3) { O.textContent = 'اكتب اسم مستخدم (تحديد الهوية) أولًا.'; fail(); return; }
        if (r.common) { O.innerHTML = '<b style="color:#FF5D73">مرفوضة:</b> هذه من أكثر الكلمات شيوعًا!'; fail(); return; }
        if (r.score < 4) { O.innerHTML = '<b style="color:#FF5D73">ضعيفة:</b> ' + r.tip; fail(); return; }
        if (!C2.checked) { O.innerHTML = 'كلمة جيدة! لكن العميل الذكي يفعّل <b>التحقق بخطوتين</b>. فعّله وأعد المحاولة.'; return; }
        O.innerHTML = '<b style="color:#3DDC97">تم إنشاء الحساب التدريبي ✓</b> اسم مستخدم + كلمة محصّنة + رمز للهاتف = ثلاث طبقات حماية.'; done();
      };
      if (already) { O.textContent = 'أنجزت هذه المهمة سابقًا ✓'; done(); }
    }
  }
};

/* مقياس قوة كلمة المرور (لا يحفظ شيئًا) */
window.pwStrength = function (p) {
  const common = ['password', '123456', '12345678', '1234', 'qwerty', '123456789', '111111', 'abc123', 'password1', '000000'];
  if (!p) return { score: 0, label: 'بانتظار جملتك…', color: '#C6C0E8', tip: '', common: false };
  if (common.includes(p.toLowerCase())) return { score: 0, label: 'مكشوفة!', color: '#FF5D73', tip: 'من أكثر الكلمات شيوعًا.', common: true };
  let s = 0; const tips = [];
  p.length >= 8 ? s++ : tips.push('اجعلها 8 رموز على الأقل');
  p.length >= 12 ? s++ : tips.push('الأفضل 12 رمزًا أو أكثر');
  /[a-z]/.test(p) && /[A-Z]/.test(p) ? s++ : tips.push('امزج حروفًا كبيرة وصغيرة');
  /\d/.test(p) ? s++ : tips.push('أضف رقمًا');
  /[^A-Za-z0-9]/.test(p) ? s++ : tips.push('أضف رمزًا مثل # أو @');
  const L = ['ضعيفة جدًا', 'ضعيفة', 'متوسطة', 'جيدة', 'قوية', 'محصّنة 🛡'][s];
  const col = ['#FF5D73', '#FF5D73', '#F5C451', '#F5C451', '#2DD4BF', '#3DDC97'][s];
  return { score: s, label: L, color: col, tip: tips[0] || 'ممتازة! سهلة التذكر وصعبة التخمين.', common: false };
};
})();
