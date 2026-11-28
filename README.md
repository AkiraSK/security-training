# 演習：学習用の脆弱なアプリで攻撃と対策を体験する

講義で聞いた攻撃を、自分の PC の中だけで動く学習用のアプリで体験します。時間の制限はありません。自分のペースで進めてください。

使うのは **OWASP Juice Shop** です。OWASP（Web アプリのセキュリティの改善に取り組む国際的な非営利団体）が作った、わざと脆弱に作られた練習用の通販サイトです。

## 必ず守ること

- **攻撃を試してよいのは、この演習で自分の PC に立てた Juice Shop（`http://127.0.0.1:3000`）だけです。**
- 会社のシステム、他人のサイト、インターネット上のサービスには、絶対に試さないでください。許可なく他人のシステムに攻撃を試すことは、不正アクセス禁止法などの法律に触れるおそれがあります。
- Juice Shop は `127.0.0.1`（自分の PC の中）にだけ公開する設定にしてあります。この設定は変えないでください。

## 事前準備（研修の前に済ませる）

次の 3 つを自分の PC に入れます。

1. **Nix**：開発に使うツールを、プロジェクトごとに同じバージョンでそろえる仕組みです。<https://nixos.org/download/> の手順で入れます。入れたら、この演習で使う「flakes」という機能を有効にします（すでに有効なら不要です）。

   ```sh
   mkdir -p ~/.config/nix
   echo "experimental-features = nix-command flakes" >> ~/.config/nix/nix.conf
   ```
2. **direnv**：ディレクトリに入ると、そのディレクトリ用の設定（使うツールや環境変数）を自動で読み込むツールです。<https://direnv.net/docs/installation.html> の手順で入れ、シェルの設定（hook）まで済ませてください。バージョン 2.29 以上が必要です。[nix-direnv](https://github.com/nix-community/nix-direnv) もあわせて入れると、2 回目以降の読み込みが速くなります。
3. **Docker**：アプリを「コンテナ」という箱に入れて、PC の環境を汚さずに動かす仕組みです。Docker Desktop・OrbStack などのどれかを入れ、`docker` コマンドが使える状態にしてください（例：OrbStack なら <https://docs.orbstack.dev/quick-start>）。

入ったかどうかは、次のコマンドで確かめます。どれもバージョンが表示されれば OK です。

```sh
nix --version
direnv --version
docker compose version
```

## 環境を立ち上げる

```sh
cd exercises
direnv allow          # 初回だけ。curl と jq が入り、環境変数 JUICE_SHOP_URL が設定される
docker compose up -d  # Juice Shop を起動する（初回は「イメージ」のダウンロードに数分かかる）
```

「イメージ」は、コンテナのもとになるファイルです。アプリと、それを動かすのに必要なものが一式入っています。初回だけインターネットからダウンロードします。

### 動いていることの確かめ方

起動から 1 分ほど待ってから、次を実行します。

```sh
curl -s -o /dev/null -w "%{http_code}\n" "$JUICE_SHOP_URL/"
```

`200` と表示されれば動いています。続けて、演習で使う課題がそろっているかを確かめます。

```sh
for n in "Score%20Board" "Login%20Admin" "DOM%20XSS"; do
  curl -s "$JUICE_SHOP_URL/api/Challenges/?name=$n" | jq -c '[.data[] | {name, solved}]'
done
```

3 行とも `"solved":false` と表示されれば準備完了です。ブラウザで <http://127.0.0.1:3000> を開いてください。

## 演習の進め方

Juice Shop には、たくさんの「課題（チャレンジ）」が用意されています。この研修では、次の 3 つに取り組みます。

- 解き方は、Juice Shop 公式のヒントと公式ガイド「[Pwning OWASP Juice Shop](https://pwning.owasp-juice.shop/)」を見ながら考えます。題名の「Pwning」は、「攻略する・打ち負かす」という意味の英語の俗語です。
- 答えをすぐに見るのではなく、まずヒントだけで考えてみてください。
- 課題を解くと、画面の上に緑の通知が出ます。

各演習の最後にある「振り返り」が、この研修でいちばん大事な部分です。攻撃が成功した理由を、自分が書くコードに置き換えて考えます。

### 演習 1：Score Board を見つける（準備運動）

- **課題**：Juice Shop の課題名「Score Board」。
- **やること**：課題の一覧ページ（Score Board）は、メニューからは見えないところに隠されています。画面やブラウザの開発者ツールを手がかりに探します。
- **ヒント**：[公式ガイドの Score Board の章](https://pwning.owasp-juice.shop/companion-guide/latest/part2/score-board.html)
- **解けたかの確かめ方**：

  ```sh
  curl -s "$JUICE_SHOP_URL/api/Challenges/?name=Score%20Board" | jq '.data[0].solved'
  ```

  `true` になれば解けています。

- **振り返り**：
  - 画面に表示していないだけのページは、隠したことになりません。ブラウザに届く JavaScript を読めば、誰でも見つけられます。
  - 見せたくないページや API は、サーバー側で「見てよい人か」を確かめる必要があります。

### 演習 2：管理者としてログインする（SQL インジェクション）

- **課題**：Juice Shop の課題名「Login Admin」（カテゴリ：Injection）。
- **やること**：パスワードを知らないまま、管理者のアカウントでログインします。ログイン画面の入力が、サーバーの中でどう使われているかを想像するのがポイントです。
- **ヒント**：[公式ガイドの Injection の章](https://pwning.owasp-juice.shop/companion-guide/latest/part2/injection.html)
- **解けたかの確かめ方**：

  ```sh
  curl -s "$JUICE_SHOP_URL/api/Challenges/?name=Login%20Admin" | jq '.data[0].solved'
  ```

- **振り返り**：このログインが破られたのは、入力された文字列をそのまま SQL 文につなげて組み立てていたからです。自分のコードでは、次のように **プレースホルダ** を使います。プレースホルダを使うと、入力はただの値として扱われ、SQL 文の一部として解釈されなくなります。

  ```js
  // NG：入力を文字列としてつなげて SQL を組み立てる
  db.query("SELECT * FROM users WHERE email = '" + email + "'");

  // OK：プレースホルダ（?）を使い、値は別に渡す
  db.query("SELECT * FROM users WHERE email = ?", [email]);
  ```

  - ORM やクエリビルダーを使っていても、生の SQL を書ける機能で文字列をつなげれば同じことが起きます。
  - 詳しくは [OWASP の SQL インジェクション対策のチートシート](https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html) と、IPA の「[安全なウェブサイトの作り方](https://www.ipa.go.jp/security/vuln/websecurity/about.html)」を読んでください。

### 演習 3：検索欄から JavaScript を動かす（XSS）

- **課題**：Juice Shop の課題名「DOM XSS」（カテゴリ：XSS）。
- **やること**：課題の説明文に書かれた内容を、入力した値がそのまま画面に表示される場所に入れて、ページの中で動かします。
- **ヒント**：[公式ガイドの XSS の章](https://pwning.owasp-juice.shop/companion-guide/latest/part2/xss.html)
- **解けたかの確かめ方**：

  ```sh
  curl -s "$JUICE_SHOP_URL/api/Challenges/?name=DOM%20XSS" | jq '.data[0].solved'
  ```

- **振り返り**：入力された文字列を、HTML としてページに埋め込んでいたのが原因です。自分のコードでは、次のように書きます。

  ```js
  // NG：入力を HTML として埋め込む
  resultTitle.innerHTML = "検索結果：" + query;

  // OK：文字として埋め込む（HTML として解釈されない）
  resultTitle.textContent = "検索結果：" + query;
  ```

  - React や Vue などのフレームワークは、ふつうに書けば自動で文字として扱います。ただし、HTML を直接差し込む機能（React の `dangerouslySetInnerHTML`、Vue の `v-html` など）を使うと守られなくなります。
  - 詳しくは [OWASP の XSS 対策のチートシート](https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html) を読んでください。

## もっとやりたい人へ

- Score Board には、ほかにも多くの課題があります。星の数が少ないものほどやさしい課題です。
- 講義で扱った CSRF と OS コマンドインジェクションは、この演習では扱いません。
  - Juice Shop の CSRF の課題は、最近のブラウザでは再現できなくなっています。
  - 対策は講義のスライドと、OWASP の [CSRF 対策のチートシート](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)・[OS コマンドインジェクション対策のチートシート](https://cheatsheetseries.owasp.org/cheatsheets/OS_Command_Injection_Defense_Cheat_Sheet.html) で確かめてください。

## 片付け

```sh
docker compose down
```

Juice Shop は止めるたびに中身がリセットされます。次に起動すると、課題はすべて解いていない状態に戻ります。
