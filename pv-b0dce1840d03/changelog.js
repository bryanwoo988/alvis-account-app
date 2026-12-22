/* What changed in each version, in the app's 3 languages. Newest first. Settings shows this as the version history. */
window.APP_VERSION = '1.10.0';
window.APP_DATE = '2026-12-22T03:30Z';   // when this version was published (Settings shows it)
window.CHANGELOG = [
  { v: '1.10.0', date: '2026-12-22', items: {
    zh: ['Group：把 Project 分成几个 Group，一个老板一个。每个 Group 有自己的邀请码，老板进来只看到那个 Group 的 Claim、收款和 retention。成本和赚多少只有你看；要给哪位老板看成本，可以单独打开。', 'Group 里有「预览」，你可以先看老板会看到什么。', 'Tender：先记下投了哪些标。到了跟进日会提醒你，可以再等一星期；中了一按变成 Project 并选 Group，没中就收起来。Tender 不算进任何总数。', '修改记录：第一次修改之后十分钟内再改同一笔，算同一次，只留一行，写原本多少和最后多少。删除照样另外一行。', '以前那个看全部账目的邀请码停用了。用它进来的人要用新的 Group 邀请码再进来。'],
    en: ['Groups: put projects into groups, one for each boss. Each group has its own invitation code, and a boss who joins sees only that group: its claims, money received and retention. Costs and profit stay yours; you can switch costs on for one person.', 'A group has a Preview, so you can see what its boss will see first.', 'Tenders: keep the tenders you have sent. On the follow-up day the app reminds you, and you can wait one more week. Won: one tap makes it a project and you pick its group. Not won: it is put aside. A tender counts in no total.', 'History: more edits to the same entry within ten minutes of the first edit count as that one edit. One line, from the original figure to the last. A delete still gets a line of its own.', 'The old invitation code that showed all the books no longer works. People who joined with it need a new group code.'],
    ms: ['Kumpulan: letak projek dalam kumpulan, satu untuk setiap bos. Setiap kumpulan ada kod jemputan sendiri, dan bos yang masuk hanya nampak kumpulan itu: claim, wang diterima dan retention. Kos dan untung kekal milik anda; kos boleh dibuka untuk seorang sahaja.', 'Kumpulan ada Pratonton, supaya anda boleh lihat dahulu apa yang bos akan nampak.', 'Tender: simpan tender yang telah dihantar. Pada hari susulan aplikasi mengingatkan anda, dan boleh ditunda seminggu. Berjaya: satu ketikan menjadikannya projek dan anda pilih kumpulannya. Tidak berjaya: ia diketepikan. Tender tidak dikira dalam mana-mana jumlah.', 'Sejarah: suntingan lagi pada rekod yang sama dalam sepuluh minit selepas suntingan pertama dikira sebagai satu suntingan. Satu baris, daripada angka asal kepada angka terakhir. Padaman tetap mendapat baris sendiri.', 'Kod jemputan lama yang menunjukkan semua akaun tidak lagi berfungsi. Mereka yang masuk dengannya perlukan kod kumpulan yang baharu.']
  } },
  { v: '1.9.10', date: '2026-12-22', items: {
    zh: ['修好：进出账的「修改记录」在窄的手机上，选 Project 的格子会超出右边。现在放不下就换到下一行。'],
    en: ['Fixed: on a narrow phone the project picker in the History tab of the Ledger ran past the right edge. It now moves to the next line when it does not fit.'],
    ms: ['Dibaiki: pada telefon sempit, pemilih projek dalam tab Sejarah di Lejar melepasi tepi kanan. Kini ia turun ke baris seterusnya jika tidak muat.']
  } },
  { v: '1.9.9', date: '2026-12-22', items: {
    zh: ['修好：手机上有些画面比屏幕宽，表格右边贴到边、右下角的「＋」跑到外面。原因是一条太长的标签没有换行。', 'Project 页的合约卡片：已收和还没 Claim 也显示占合约几 %。', '改 Claim 的金额时，retention 照 Project 的规则跟着算。自己填的数目不会被盖掉，下面有一个按钮，按一下就照规则算。', 'Retention 的上限照 Claim 的先后算：前面的 Claim 扣满了，后面的就不再扣。Project 的设定里会写出上限是多少钱。'],
    en: ['Fixed: on a phone some screens were wider than the screen, so a form ran to the right edge and the round + button sat off the side. A long label that did not wrap was the cause.', 'The contract card on a project page: Received and Not yet claimed now show their % of the contract too.', 'When you change a claim\'s amount, its retention follows the project\'s rule. A figure you typed yourself is never overwritten: a button under it takes the rule\'s figure in one tap.', 'The retention limit follows the order of the claims: once earlier claims have filled it, later ones hold nothing. The project\'s settings now show the limit in money.'],
    ms: ['Dibaiki: pada telefon, sesetengah skrin lebih lebar daripada paparan, jadi borang rapat ke tepi kanan dan butang + terkeluar. Puncanya satu label panjang yang tidak dipatahkan.', 'Kad kontrak pada halaman projek: Diterima dan Belum dituntut kini turut menunjukkan % daripada kontrak.', 'Apabila jumlah claim diubah, retention mengikut peraturan projek. Angka yang anda taip sendiri tidak ditindih: butang di bawahnya mengambil angka peraturan dengan satu ketikan.', 'Had retention mengikut turutan claim: apabila claim terdahulu sudah memenuhinya, claim kemudian tidak menahan apa-apa. Tetapan projek kini menunjukkan had dalam bentuk wang.']
  } },
  { v: '1.9.8', date: '2026-12-22', items: {
    zh: ['开 Claim 可以填金额，也可以填占合约的 %：填 30（或 0.3）就算出金额，填金额就算出 %。', '下面会显示连这次一共 Claim 了合约的几 %、还剩多少；超过合约会提醒。'],
    en: ['A claim can be entered as an amount or as a % of the contract: type 30 (or 0.3) and the amount is worked out, or type the amount and the % is.', 'Under it you see how much of the contract is claimed with this one and what is left, with a warning when it goes over the contract.'],
    ms: ['Claim boleh diisi sebagai jumlah atau sebagai % kontrak: taip 30 (atau 0.3) dan jumlah dikira, atau taip jumlah dan % dikira.', 'Di bawahnya dipaparkan berapa % kontrak telah dituntut termasuk yang ini dan bakinya, dengan amaran jika melebihi kontrak.']
  } },
  { v: '1.9.7', date: '2026-12-22', items: {
    zh: ['登入页更干净：拿掉 logo 后面的圆圈线条。'],
    en: ['A cleaner sign-in page: the ring lines behind the logo are gone.'],
    ms: ['Halaman log masuk lebih kemas: garisan bulatan di belakang logo dibuang.']
  } },
  { v: '1.9.6', date: '2026-12-22', items: {
    zh: ['新的登入页：没登入时一打开就看到，可以用 Google 登入、输入邀请码，或先不登入。右上角可以换语言。', '「加到主画面」的教学：iPhone 和 Android 各三步，在登入页和设定里都找得到。', '分享这个 App：多了「分享」按钮，直接开手机的分享选单；QR code 放到中间。', '设定里的说明改短了。'],
    en: ['A new sign-in page: it shows when the app opens signed out, with Google, an invitation code, or carrying on without signing in. Change the language at the top right.', 'A guide to Add to Home Screen: three steps each for iPhone and Android, on the sign-in page and in Settings.', 'Share this app: a Share button opens the phone\'s own share menu, and the QR code is centred.', 'Shorter explanations in Settings.'],
    ms: ['Halaman log masuk baharu: dipapar apabila aplikasi dibuka tanpa log masuk, dengan Google, kod jemputan, atau teruskan tanpa log masuk. Tukar bahasa di atas kanan.', 'Panduan Tambah ke Skrin Utama: tiga langkah untuk iPhone dan Android, pada halaman log masuk dan dalam Tetapan.', 'Kongsi aplikasi ini: butang Kongsi membuka menu kongsi telefon, dan kod QR di tengah.', 'Penerangan dalam Tetapan dipendekkan.']
  } },
  { v: '1.9.2', date: '2026-12-22', items: {
    zh: ['修好：在设定里改任何一项（语言、外观、通知开关等），画面不再跳回最上面，会留在你滑到的位置。', '正在打字时设定画面重画，打到一半的字和游标不会不见。'],
    en: ['Fixed: changing anything in Settings (language, appearance, a notification switch and so on) no longer jumps back to the top. The sheet stays where you scrolled to.', 'If Settings redraws while you are typing, the half-typed text and the cursor stay.'],
    ms: ['Dibaiki: mengubah apa-apa dalam Tetapan (bahasa, rupa, suis pemberitahuan dan lain-lain) tidak lagi melompat ke atas. Paparan kekal di tempat anda tatal.', 'Jika Tetapan dilukis semula semasa anda menaip, teks separuh taip dan kursor kekal.']
  } },
  { v: '1.9.1', date: '2026-12-22', items: {
    zh: ['新的 app 图标：一页账、往上的柱子、一个打勾的硬币。加到手机主画面和浏览器分页上都是这个图标。', '把 app 的网址发给别人时，聊天软件会显示预览图、app 的名字和一句介绍。', '登入之后，选单里的「设定」和设定里的账号那一格会显示你的 Google 头像。'],
    en: ['A new app icon: a ledger page, rising bars and a ticked coin. It shows on the phone\'s Home Screen and on the browser tab.', 'When you send the app\'s address to someone, chat apps now show a preview picture, the app\'s name and a line about it.', 'After you sign in, Settings in the menu and the account row in Settings show your Google picture.'],
    ms: ['Ikon aplikasi baharu: satu halaman lejar, bar menaik dan syiling bertanda. Ia dipapar di Skrin Utama telefon dan pada tab pelayar.', 'Apabila anda menghantar alamat aplikasi kepada seseorang, aplikasi sembang kini memaparkan gambar pratonton, nama aplikasi dan satu baris tentangnya.', 'Selepas log masuk, Tetapan dalam menu dan baris akaun dalam Tetapan memaparkan gambar Google anda.']
  } },
  { v: '1.9.0', date: '2026-12-22', items: {
    zh: ['手机通知：登入后，在设定的「通知」里打开「这台手机的通知」。iPhone 要先把 app 加到主画面，再从主画面打开。', '到期的事每天早上 9 点通知一次：要收的 Claim、要付的账单、Retention、欠款到了提醒金额、自己设的提醒。', '有人在十分钟之后修改或删除账目，被邀请来看的人会马上收到通知；有人用邀请码加入，写账的人会马上收到通知。'],
    en: ['Notifications on the phone: after signing in, turn on "Notifications on this phone" under Notifications in Settings. On iPhone, first add the app to the Home Screen and open it from there.', 'What is due is sent once each morning at 9:00: claims to collect, bills to pay, retention, an amount owed that reached your figure, and your own reminders.', 'When an entry is edited or deleted after its ten minutes, the people invited to view are told at once. When someone joins with the invitation code, the owner is told at once.'],
    ms: ['Pemberitahuan pada telefon: selepas log masuk, hidupkan "Pemberitahuan pada telefon ini" di bawah Pemberitahuan dalam Tetapan. Pada iPhone, tambah aplikasi ke Skrin Utama dahulu dan buka dari sana.', 'Perkara yang tiba masanya dihantar sekali setiap pagi pada 9:00: claim untuk dikutip, bil untuk dibayar, retention, hutang yang mencapai angka anda, dan peringatan anda sendiri.', 'Apabila entri diubah atau dipadam selepas sepuluh minit, orang yang dijemput untuk melihat diberitahu serta-merta. Apabila seseorang menyertai dengan kod jemputan, pemilik diberitahu serta-merta.']
  } },
  { v: '1.8.1', date: '2026-12-22', items: {
    zh: ['把 app 加到手机主画面时，现在有正式的图标。', '登入或云端没设定好时，会用一句话说清楚是哪一步没做好。', '为手机通知做好准备（还没开启）。'],
    en: ['The app now has a proper icon when you add it to the phone\'s Home Screen.', 'If sign-in or the cloud is not fully set up, the app now says in one line which set-up step is missing.', 'Groundwork for notifications on the phone (not turned on yet).'],
    ms: ['Aplikasi kini mempunyai ikon yang betul apabila ditambah ke Skrin Utama telefon.', 'Jika log masuk atau awan belum siap ditetapkan, aplikasi kini menyatakan dalam satu baris langkah mana yang belum dibuat.', 'Persediaan untuk pemberitahuan pada telefon (belum dihidupkan).']
  } },
  { v: '1.8.0', date: '2026-12-21', items: {
    zh: ['可以用 Google 登入了（设定最上面的「账户」）。登入后把账存到云端，换手机或电脑登入同一个账户就看得到。不登入也照样能用。', '邀请别人查看：给对方邀请码或邀请链接，对方用 Google 登入后可以看全部的账和修改记录，但不能新增、修改或删除。你看得到谁在看，也可以移除。', '登入之后，修改记录存在云端，会写上是谁改的，app 里没有人改得了也删不掉。', '有人用邀请码加入时，总览最上面会告诉你。'],
    en: ['You can now sign in with Google ("Account" at the top of Settings). Once signed in, the books are kept in the cloud and are there on any phone or computer you sign in on. The app still works without signing in.', 'Invite someone to view: give them the invitation code or link. After they sign in with Google they can see all the books and the history, and cannot add, edit or delete anything. You can see who is viewing and remove them.', 'When signed in, the change history is kept in the cloud with the name of who made each change, and nobody can change or remove it in the app.', 'When someone joins with your code, the top of Overview tells you.'],
    ms: ['Kini boleh log masuk dengan Google ("Akaun" di bahagian atas Tetapan). Selepas log masuk, buku disimpan di awan dan ada pada mana-mana telefon atau komputer yang anda log masuk. Aplikasi masih boleh digunakan tanpa log masuk.', 'Jemput seseorang untuk melihat: beri kod atau pautan jemputan. Selepas log masuk dengan Google, mereka boleh melihat semua buku dan sejarah, tetapi tidak boleh menambah, mengubah atau memadam. Anda boleh lihat siapa yang melihat dan mengeluarkan mereka.', 'Apabila log masuk, sejarah perubahan disimpan di awan dengan nama orang yang membuat setiap perubahan, dan tiada sesiapa boleh mengubah atau membuangnya dalam aplikasi.', 'Apabila seseorang menyertai dengan kod anda, bahagian atas Ringkasan akan memberitahu anda.']
  } },
  { v: '1.7.1', date: '2026-12-21', items: {
    zh: ['在「提醒」那一格，右上角的按钮改成「＋ 新提醒」。', '还没有资料时，说明文字和按钮之间留多一点空间。', '为之后的 Google 登入和邀请别人查看做好准备（还没开启）。'],
    en: ['On the Reminders tab, the button at the top right is now "+ New reminder".', 'A little more space between the text and the button on empty screens.', 'Groundwork for Google sign-in and inviting others to view (not turned on yet).'],
    ms: ['Di tab Peringatan, butang di kanan atas kini "+ Peringatan baharu".', 'Sedikit lagi ruang antara teks dan butang pada skrin kosong.', 'Persediaan untuk log masuk Google dan menjemput orang lain melihat (belum dihidupkan).']
  } },
  { v: '1.7.0', date: '2026-12-21', items: {
    zh: ['新的「提醒」：设一个日期，或每个星期、每个月、每三个月、每半年、每年重复，提醒自己去收账。在 Project 那一页的第三个切换，也可以从「＋」加。', '提醒到期会显示在总览最上面；按「做好了」，重复的提醒会自动跳到下一次。', '每个提醒都可以「加进日历」，重复的也会在日历里重复。', '过了十分钟有人改账或删账，总览最上面会多一行提示，按一下就看修改记录。', '设定里多了「通知」：六种提醒各有开关。'],
    en: ['New "Reminders": set one date, or repeat every week, month, 3 months, 6 months or year, to remind yourself to collect payment. It is the third switch on the Projects screen, and you can also add one from the + button.', 'A reminder that is due shows at the top of Overview. Tap "Done" and a repeating reminder moves to its next date by itself.', 'Each reminder can be added to your calendar, and a repeating one repeats there too.', 'When an entry is edited or deleted after the ten minutes, a line appears at the top of Overview. Tap it to see the history.', 'Settings has a new "Notifications" group, with a switch for each of the six kinds.'],
    ms: ['"Peringatan" baharu: tetapkan satu tarikh, atau ulang setiap minggu, bulan, 3 bulan, 6 bulan atau tahun, untuk mengingatkan diri mengutip bayaran. Ia suis ketiga di skrin Projek, dan boleh juga ditambah dari butang +.', 'Peringatan yang tiba masanya dipapar di bahagian atas Ringkasan. Tekan "Selesai" dan peringatan berulang beralih ke tarikh seterusnya dengan sendiri.', 'Setiap peringatan boleh ditambah ke kalendar, dan yang berulang turut berulang di sana.', 'Apabila entri diubah atau dipadam selepas sepuluh minit, satu baris muncul di bahagian atas Ringkasan. Tekan untuk melihat sejarah.', 'Tetapan ada kumpulan "Pemberitahuan" baharu, dengan suis bagi setiap satu daripada enam jenis.']
  } },
  { v: '1.6.1', date: '2026-12-21', items: {
    zh: ['被删的账在修改记录里打开，也看得到它当初是几时加的。', '打开表格时，底下那行提示会先收起来，不再挡住内容。'],
    en: ['A deleted entry opened from the history now also shows when it was first added.', 'The short message at the bottom now steps aside when a form opens, so it no longer covers it.'],
    ms: ['Entri yang dipadam, apabila dibuka dari sejarah, kini turut menunjukkan bila ia mula ditambah.', 'Mesej ringkas di bawah kini beralih apabila borang dibuka, jadi ia tidak lagi menutupnya.']
  } },
  { v: '1.6.0', date: '2026-12-21', items: {
    zh: ['新的「修改记录」：每一笔账几时新增、几时修改（改之前和改之后）、几时删除，都会自动记下来，在「进出账」那一页最右边的切换。', '点开任何一笔账，下面看得到这笔账自己的记录。', 'app 里没有办法改或删这些记录；被删的账还可以在修改记录里打开来看。', '刚加的账有 10 分钟可以撤回或改错，这不算修改；过了 10 分钟，再改或删都会记下来。', '备份档会带着修改记录；导入备份时不会盖掉原有的记录，导入本身也会记一笔。', '图表：数目是 0 的不再画一小条；「钱花在哪里」写明是按账单日期算。'],
    en: ['New "History": every entry added, edited (with the value before and after) or deleted is recorded automatically. It is the last switch on the Ledger screen.', 'Open any entry to see its own history underneath.', 'The app has no way to change or remove these records, and a deleted entry can still be opened from the history.', 'A new entry can be undone or corrected for 10 minutes without it counting as an edit. After 10 minutes every edit or delete is recorded.', 'The backup file carries the history. An import never replaces a history line, and the import itself is recorded.', 'Charts: a zero amount no longer draws a small bar, and "Where the money went" says it is counted by bill date.'],
    ms: ['"Sejarah" baharu: setiap entri yang ditambah, diubah (dengan nilai sebelum dan selepas) atau dipadam direkodkan secara automatik. Ia suis terakhir di skrin Lejar.', 'Buka mana-mana entri untuk melihat sejarahnya sendiri di bawah.', 'Aplikasi ini tiada cara untuk mengubah atau membuang rekod ini, dan entri yang dipadam masih boleh dibuka dari sejarah.', 'Entri baharu boleh dibuat asal atau dibetulkan dalam 10 minit tanpa dikira sebagai ubahan. Selepas 10 minit setiap ubahan atau pemadaman direkodkan.', 'Fail sandaran membawa sejarah bersama. Import tidak sekali-kali menggantikan baris sejarah, dan import itu sendiri direkodkan.', 'Carta: jumlah sifar tidak lagi melukis bar kecil, dan "Ke mana wang pergi" menyatakan ia dikira mengikut tarikh bil.']
  } },
  { v: '1.5.0', date: '2026-12-21', items: {
    zh: ['总览的图表可以选时间段：这个月、最近 3 个月、最近 6 个月、今年、全部，或者自己选开始和结束日期。', '「钱花在哪里」可以看圆环图或横条图。', '「收和付」可以看柱状图、折线图，或者累计净额。', '选好的时间段和图表种类会记住，下次打开还是一样。'],
    en: ['The charts on the overview now have a period picker: this month, last 3 months, last 6 months, this year, all time, or your own start and end dates.', '"Where the money went" can be shown as a ring or as bars.', '"Money in and out" can be shown as bars, as a line, or as a running net.', 'The period and the kinds of chart you pick are remembered for next time.'],
    ms: ['Carta di ringkasan kini ada pemilih tempoh: bulan ini, 3 bulan lepas, 6 bulan lepas, tahun ini, semua, atau tarikh mula dan tamat pilihan sendiri.', '"Ke mana wang pergi" boleh dipapar sebagai gelang atau bar.', '"Wang masuk dan keluar" boleh dipapar sebagai bar, garis, atau baki bersih terkumpul.', 'Tempoh dan jenis carta yang dipilih akan diingat untuk kali seterusnya.']
  } },
  { v: '1.4.2', date: '2026-12-21', items: {
    zh: ['设定里的备份改叫「导出备份档」和「导入备份档」，比较好找。', '导入备份时，公司名字、钱的单位和收账提醒金额也会一起带过来。', '「已更新到新版本」那一行字停久一点，看得清楚。'],
    en: ['The backup rows in Settings are now called "Export backup file" and "Import backup file", so they are easier to find.', 'An import now also brings the company name, the currency and the collection reminder amount.', 'The "Updated to the new version" line stays a little longer, so it can be read.'],
    ms: ['Baris sandaran dalam Tetapan kini dinamakan "Eksport fail sandaran" dan "Import fail sandaran", supaya lebih mudah dicari.', 'Import kini turut membawa nama syarikat, mata wang dan jumlah peringatan kutipan.', 'Baris "Dikemas kini ke versi baharu" kekal lebih lama supaya sempat dibaca.']
  } },
  { v: '1.4.1', date: '2026-12-21', items: {
    zh: ['设定里的版本那一行，会写这个版本是几时更新的。'],
    en: ['The version row in Settings now says when this version was published.'],
    ms: ['Baris versi dalam Tetapan kini menyatakan bila versi ini diterbitkan.']
  } },
  { v: '1.4.0', date: '2026-12-21', items: {
    zh: ['有新版本时会通知：app 开着时跳一条「有新版本 · 更新」，刚打开时直接换成新版并告诉你。', '设定里多一行，按一下就检查有没有新版本。', 'Retention 搬进 Project 那一页，上面有「Project」和「Retention」两个切换。', '设定放进底部的选单，画面右上角的齿轮拿掉了。'],
    en: ['You are told when there is a new version: a "New version available · Update" bar while the app is open, and when you have just opened it the new version goes in at once and a line says so.', 'Settings has a row that checks for a new version when you tap it.', 'Retention now lives on the Projects screen, behind two switches at the top: Projects and Retention.', 'Settings is in the bottom menu, and the gear at the top right is gone.'],
    ms: ['Anda dimaklumkan apabila ada versi baharu: bar "Versi baharu tersedia · Kemas kini" semasa aplikasi dibuka, dan jika baru dibuka versi baharu terus dipasang dan satu baris memaklumkannya.', 'Tetapan ada satu baris yang menyemak versi baharu apabila ditekan.', 'Retention kini berada di skrin Projek, di sebalik dua suis di atas: Projek dan Retention.', 'Tetapan berada dalam menu bawah, dan ikon gear di kanan atas dibuang.']
  } },
  { v: '1.3.0', date: '2026-12-21', items: {
    zh: ['设定重新整理：分成公司、显示、下载和备份、关于四组，每一行一样高，字在左、按钮在右。', '在设定里打的公司名字、钱的单位和收账提醒金额，离开格子就会保存。', '八种外观改成一排圆点，选了哪个会写出名字。', '画面往下滑时，圆形的「＋」按钮会先让开，不再盖住金额和按钮。', '示范资料的提示条变小，第一页的四个步骤改成 1 到 4 的编号。'],
    en: ['Settings is tidied into four groups: Company, Display, Export and backup, About. Every row is the same height, with the label on the left and the control on the right.', 'Company name, currency and the collection reminder amount are kept as soon as you leave the box.', 'The eight looks are now a row of dots, and the one you picked is named.', 'The round "+" button steps aside while you scroll down, so it no longer covers amounts and buttons.', 'The sample-data notice is smaller, and the four steps on the first screen are numbered 1 to 4.'],
    ms: ['Tetapan disusun semula kepada empat kumpulan: Syarikat, Paparan, Eksport dan sandaran, Perihal. Setiap baris sama tinggi, label di kiri dan kawalan di kanan.', 'Nama syarikat, mata wang dan jumlah peringatan kutipan disimpan sebaik sahaja anda meninggalkan kotak.', 'Lapan rupa kini sebaris titik, dan rupa yang dipilih dinamakan.', 'Butang bulat "+" beralih ke tepi semasa anda menatal ke bawah, jadi ia tidak lagi menutup jumlah dan butang.', 'Notis data contoh lebih kecil, dan empat langkah di skrin pertama dinomborkan 1 hingga 4.']
  } },
  { v: '1.2.1', date: '2026-12-21', items: {
    zh: ['第一次打开默认用英文。华语和马来文照样可以换，换了会记住。'],
    en: ['The app opens in English the first time. Chinese and Malay are still one tap away, and your choice is remembered.'],
    ms: ['Aplikasi dibuka dalam bahasa Inggeris pada kali pertama. Bahasa Cina dan Melayu masih boleh dipilih, dan pilihan anda diingati.']
  } },
  { v: '1.2.0', date: '2026-12-21', items: {
    zh: ['界面全部重新设计：总览一张大卡片看赚多少、要收、要付、Retention。', '每个 Project 一条进度条：已收、已 Claim 未收、还没 Claim。', '钱花在哪里用圆环图，收和付用柱状图。', '四个快捷按钮：收钱、付钱、开 Claim、记账单。', 'Retention 用时间线显示几时可以收回。', 'Supplier / Contractor 显示已付几 %，进出记录改成一行一笔。'],
    en: ['The whole interface is redesigned: one card on the overview shows profit, to collect, to pay and retention.', 'One bar for each project: received, claimed and not in yet, not yet claimed.', 'A ring chart for where the money went, and bars for money in and out.', 'Four shortcuts: receive, pay, claim, bill.', 'Retention shows on a timeline when it comes back.', 'Suppliers and contractors show the % paid, and the statement is one line per entry.'],
    ms: ['Seluruh antara muka direka semula: satu kad di ringkasan menunjukkan untung, perlu dikutip, perlu dibayar dan retention.', 'Satu bar bagi setiap projek: diterima, dituntut tetapi belum masuk, belum dituntut.', 'Carta gelang untuk ke mana wang dibelanjakan, dan bar untuk wang masuk dan keluar.', 'Empat pintasan: terima, bayar, claim, bil.', 'Retention ditunjukkan pada garis masa bila ia boleh dituntut.', 'Pembekal dan kontraktor menunjukkan % dibayar, dan penyata satu baris bagi setiap rekod.']
  } },
  { v: '1.1.0', date: '2026-12-21', items: {
    zh: ['三种语言：中文、English、Bahasa Melayu。', '八种外观：4 个浅色、4 个深色，可以跟随手机。', '每个 Supplier / Contractor 的进、出、余额，和进出记录。', '成本分类：材料、机械、管理费（工钱）、Contractor 工程、其他。看得到钱花在哪里。', '每个 Project 赚多少，和分几 % 是多少（默认 5%）。', 'Retention 默认完工后 6 个月收回，可以加到手机日历提醒。', '收账提醒金额：客户欠到你设的数目就提醒。', '读 LOA / Agreement，帮你填 Project 资料（要在 Claude 里打开）。', '导出 Excel 和 CSV，下载备份档。', '版本记录，和用 QR code 分享 App。'],
    en: ['Three languages: 中文, English, Bahasa Melayu.', 'Eight looks: 4 light and 4 dark, and it can follow your phone.', 'In, out and balance for each supplier and contractor, with a statement.', 'Cost categories: materials, machinery, management fee (wages), contractor work, other. See where the money went.', 'Profit for each project, and what a share of it comes to (5% unless you change it).', 'Retention is released 6 months after completion unless you change it, and can be added to your phone calendar.', 'Collection reminder amount: a reminder when a client owes the figure you set.', 'Read an LOA or agreement to fill in the project (when opened inside Claude).', 'Export to Excel and CSV, and download a backup file.', 'Version history, and sharing the app by QR code.'],
    ms: ['Tiga bahasa: 中文, English, Bahasa Melayu.', 'Lapan rupa: 4 cerah dan 4 gelap, dan boleh ikut telefon.', 'Masuk, keluar dan baki bagi setiap pembekal dan kontraktor, dengan penyata.', 'Kategori kos: bahan, jentera, yuran pengurusan (upah), kerja kontraktor, lain-lain. Lihat ke mana wang dibelanjakan.', 'Untung setiap projek, dan jumlah bahagiannya (5% melainkan diubah).', 'Retention dilepaskan 6 bulan selepas siap melainkan diubah, dan boleh ditambah ke kalendar telefon.', 'Jumlah peringatan kutipan: peringatan apabila klien berhutang sebanyak angka yang ditetapkan.', 'Baca LOA atau perjanjian untuk mengisi projek (apabila dibuka dalam Claude).', 'Eksport ke Excel dan CSV, dan muat turun fail sandaran.', 'Sejarah versi, dan kongsi aplikasi dengan kod QR.']
  } },
  { v: '1.0.0', date: '2026-12-21', items: {
    zh: ['第一个版本：Project、Claim、账单、收款、付款，和 retention 几时可以收回。'],
    en: ['First version: projects, claims, bills, money received and paid, and when retention comes back.'],
    ms: ['Versi pertama: projek, claim, bil, wang diterima dan dibayar, dan bila retention boleh dituntut.']
  } }
];
