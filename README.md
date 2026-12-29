# MyAppStore

여러 프로젝트에서 빌드한 안드로이드 앱(APK)과 윈도우 앱(EXE)을 모아 보여주는 모바일 전용 앱 스토어입니다. 스토어의 개발 규칙은 [CLAUDE.md](CLAUDE.md)에 있습니다.

```
앱 프로젝트 (여러 개)                 MyAppStore
GitHub Actions로 APK, EXE 빌드  →  Releases에 태그로 구분해 게시  →  스토어 사이트 자동 갱신
```

스토어는 릴리즈에 첨부된 파일의 확장자로 플랫폼을 구분합니다.

| 릴리즈의 첨부 파일 | 스토어에 나오는 곳 |
|---|---|
| `.apk` | 안드로이드 탭 |
| `.exe` | 윈도우 탭 |
| `.apk`와 `.exe` | 두 탭 모두. 상세 화면에서 골라 받음 |

이 문서는 **각 앱 프로젝트에 배포 워크플로를 넣는 방법**을 담고 있습니다. 앱 프로젝트에서 Claude Code를 열고 아래처럼 요청합니다.

```text
github action workflow를 아래 문서를 참고하여 수정
https://raw.githubusercontent.com/immh78/MyAppStore/refs/heads/main/README.md
```

## 이 문서를 참고해 작업하는 Claude Code에게

사용자가 앱 프로젝트에서 이 문서의 주소를 주고 워크플로 수정을 요청했다면 다음 순서로 진행한다.

1. 문서를 요약본이 아닌 원문으로 읽는다. 예: `curl -fsSL {이 문서 주소}`
2. `git remote get-url origin`의 저장소 이름으로 [앱별 값](#앱별-값)에서 해당 앱을 찾는다. 없거나 확실하지 않으면 APP_SLUG, APP_NAME, PLATFORMS를 제안하고 사용자에게 확인받는다.
3. PLATFORMS는 앱별 값을 따르되, 프로젝트에서 실제로 빌드할 수 있는 것과 다르면 사용자에게 알리고 확인받는다. 윈도우가 없으면 프롬프트의 윈도우 항목을, 안드로이드가 없으면 안드로이드 항목을 건너뛴다.
4. FoodPay는 [전용 프롬프트](#foodpay-myapp에서-전환)를, 나머지는 앱별 값을 넣은 [공통 프롬프트](#공통-프롬프트)를 따른다.
5. 작업을 마칠 때 [토큰 등록](#2-앱-저장소에-토큰-등록-앱마다)을 보고 `MYAPPSTORE_RELEASE_TOKEN` 등록 방법을 안내한다. 이 문서의 링크만 주지 말고, 실제 저장소 이름을 넣은 명령과 주소를 답변에 직접 적는다.

## 사용 순서

### 1. MyAppStore 준비 (처음 한 번)

**저장소에 첫 커밋을 올립니다.** 비어 있는 저장소에는 릴리즈를 만들 수 없습니다.

**게시용 토큰을 만듭니다.** 앱 저장소의 기본 토큰으로는 다른 저장소에 릴리즈를 만들 수 없습니다.

1. [토큰 만들기](https://github.com/settings/personal-access-tokens/new) 화면을 엽니다. (GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens)
2. Token name에 `MyAppStore release`처럼 용도를 적고 Expiration에서 만료일을 정합니다.
3. Repository access에서 `Only select repositories`를 고르고 `immh78/MyAppStore` **하나만** 선택합니다. 앱 저장소가 아닙니다.
4. Permissions의 Repository permissions에서 Contents를 `Read and write`로 설정합니다.
5. 토큰을 만들고 `github_pat_`로 시작하는 값을 복사합니다. **이 값은 만든 직후에만 볼 수 있습니다.**

토큰 하나를 모든 앱 저장소에 등록해 쓸 수 있습니다. 값을 잃어버렸으면 새 토큰을 만듭니다. 기존 토큰을 재발급(Regenerate)하면 이전 값은 무효가 되므로, 이미 등록한 앱 저장소의 값도 모두 바꿔야 합니다.

> 이 토큰은 릴리즈뿐 아니라 스토어 코드도 수정할 수 있습니다. Actions secret 외의 곳에 저장하지 말고, Claude Code 대화창에도 붙여넣지 마세요.

### 2. 앱 저장소에 토큰 등록 (앱마다)

각 앱 저장소에 `MYAPPSTORE_RELEASE_TOKEN`이라는 이름으로 등록합니다. 두 방법 중 하나만 하면 됩니다.

**먼저 등록 여부를 확인합니다.** 목록에 이름이 있으면 이미 등록된 것입니다. 값은 표시되지 않습니다.

```
gh secret list --repo immh78/{앱 저장소}
```

**방법 A. gh로 등록**

1. Claude Code가 아닌 **별도의 터미널**을 엽니다. 처음 쓴다면 `gh auth login`으로 로그인합니다.
2. 아래 명령을 실행합니다.

   ```
   gh secret set MYAPPSTORE_RELEASE_TOKEN --repo immh78/{앱 저장소}
   ```

3. 값을 묻는 줄이 나오면 토큰을 붙여넣고 Enter를 누릅니다. 명령 기록에 남지 않도록 `--body`로 토큰을 직접 쓰지 않습니다.

**방법 B. GitHub 웹에서 등록**

1. `https://github.com/immh78/{앱 저장소}/settings/secrets/actions/new`를 엽니다. (앱 저장소 → Settings → Secrets and variables → Actions → New repository secret)
2. Name에 `MYAPPSTORE_RELEASE_TOKEN`을 입력합니다.
3. Secret에 토큰을 붙여넣고 `Add secret`을 누릅니다.

`Variables` 탭이 아니라 `Secrets` 탭에 등록해야 합니다. 토큰을 교체할 때는 방법 A를 다시 실행하거나, 웹의 목록에서 연필 아이콘을 눌러 새 값을 넣습니다.

**등록했는데 배포가 실패한다면**

| 증상 | 확인할 것 |
|---|---|
| 토큰이 없다고 나옴 | secret 이름의 오타, MyAppStore가 아닌 앱 저장소에 등록했는지 |
| `401` 또는 `Bad credentials` | 토큰이 만료·폐기되었거나 값이 잘못 복사됨 |
| `403` 또는 `Resource not accessible` | Contents 권한이 `Read and write`인지, 선택한 저장소가 MyAppStore인지 |

안드로이드 서명 키 관련 secret은 앱마다 이름이 다릅니다. 이미 있으면 그대로 쓰고, 없으면 작업이 끝난 뒤 Claude Code가 알려주는 목록대로 등록합니다. 윈도우 앱은 코드 서명 인증서가 없어도 배포할 수 있습니다. ([윈도우 앱 배포 시 알아둘 점](#윈도우-앱-배포-시-알아둘-점) 참고)

### 3. 프롬프트 실행 (앱마다)

1. 앱 프로젝트 폴더에서 `git pull`로 최신 상태를 받고 Claude Code를 엽니다.
2. 문서 맨 위의 짧은 프롬프트를 실행합니다. Claude Code가 이 문서에서 앱에 맞는 값을 찾아 진행합니다.

직접 지정하고 싶으면 [공통 프롬프트](#공통-프롬프트)를 복사해 `앱 정보`를 [앱별 값](#앱별-값)으로 바꿔 실행합니다. FoodPay만 [전용 프롬프트](#foodpay-myapp에서-전환)를 씁니다.

### 4. 시험 배포

변경 내용을 확인하고 푸시한 뒤, **pre-release로 먼저 실행**합니다. pre-release는 스토어에 나오지 않습니다.

- [ ] [MyAppStore Releases](https://github.com/immh78/MyAppStore/releases)에 `{slug}-v{버전}` 태그로 올라왔다
- [ ] 파일명이 `{앱이름}-v{버전}.apk`, `{앱이름}-v{버전}.exe`이고, 지원하는 플랫폼의 파일이 **모두** 있다
- [ ] 본문에 변경 내역만 있다
- [ ] 안드로이드: 기존 앱이 설치된 휴대폰에서 **삭제하지 않고** 업데이트된다
- [ ] 윈도우: 개발 도구가 없는 PC에서 EXE **파일 하나만** 받아 실행된다
- [ ] 윈도우: 기존 버전이 있는 PC에서 설정과 데이터를 유지한 채 업데이트된다

모두 확인되면 정식 버전으로 배포합니다.

### 윈도우 앱 배포 시 알아둘 점

- **EXE 파일 하나로 배포합니다.** 설치 프로그램이나 단독 실행 파일 중 하나를 고릅니다. 스토어는 ZIP과 MSI를 표시하지 않습니다.
- **서명하지 않은 EXE는 처음 실행할 때 ‘Windows의 PC 보호’ 창이 뜰 수 있습니다.** `추가 정보 → 실행`으로 열 수 있고, 스토어 상세 화면에도 안내가 나옵니다. 스마트 앱 컨트롤을 켰거나 회사에서 관리하는 PC에서는 실행이 아예 막힐 수 있습니다.
- **EXE와 저장소는 공개됩니다.** 토큰, 비밀번호, 내부 서버 주소를 프로그램에 넣지 않습니다.
- **안드로이드와 윈도우를 모두 지원하는 앱은 같은 버전으로 한 릴리즈에 올립니다.** 한쪽만 바뀌어도 두 파일을 함께 빌드해 올리는 것이 기본입니다. 한쪽 파일만 올린 릴리즈가 있으면 스토어는 다른 쪽의 마지막 파일을 이전 버전에서 찾아 계속 보여줍니다.
- **두 앱의 버전을 따로 관리해야 한다면 slug를 나눕니다.** 예: `myapp`, `myapp-pc`. 스토어에는 서로 다른 앱으로 나옵니다.

## 공통 프롬프트

````text
이 프로젝트의 앱(안드로이드 APK, 윈도우 EXE)을 GitHub Actions로 빌드해 공개 배포 저장소 immh78/MyAppStore의 Releases에 게시하도록 워크플로를 만들거나 고쳐줘.

# 앱 정보
- APP_SLUG: {소문자 영문, 숫자, 하이픈}
- APP_NAME: {영문 앱 이름, 공백 없음}
- PLATFORMS: {android / windows / android, windows}
- 참고: {앱별 주의점. 없으면 "없음"}

아래에서 [안드로이드], [윈도우]로 표시한 항목은 PLATFORMS에 있는 것만 적용한다.

# 먼저 확인할 것
수정하기 전에 아래를 조사하고 결과를 짧게 알려줘.
- 로컬이 원격 기본 브랜치의 최신 상태인가 (뒤처져 있으면 멈추고 알릴 것)
- .github/workflows의 기존 릴리즈 워크플로와 실행 방법
- 앱 버전을 정하는 방식과, 두 플랫폼이 같은 버전을 쓰는지
- [안드로이드] 프로젝트 위치(루트 또는 android/)와 필요한 JDK, 빌드 명령
- [안드로이드] versionName, versionCode를 정하는 방식
- [안드로이드] 릴리즈 서명 설정과 사용하는 secret 이름
- [윈도우] 프로젝트 위치, 빌드 도구(Electron, Tauri, .NET, PyInstaller 등)와 빌드 명령
- [윈도우] 결과물 형태(설치 프로그램 또는 단독 실행 파일)와, EXE 하나만으로 설치하거나 실행할 수 있는지
- [윈도우] 자동 업데이트나 새 버전 확인 기능이 있는지, 있으면 어느 주소의 어떤 파일(latest.yml 등)을 읽는지
- 빌드에 필요하지만 커밋되지 않은 파일(.env.local, google-services.json 등)
- 앱이나 문서가 이 저장소의 릴리즈 주소를 사용하는지(앱 내 업데이트 확인, 다운로드 링크 등)

# 게시 규칙 (스토어가 이 형식으로 읽으므로 정확히 지킬 것)
- 저장소: immh78/MyAppStore
- 태그: {APP_SLUG}-v{major.minor.patch}   예: foodpay-v1.22.3
- 릴리즈 제목: {APP_NAME} v{버전}          예: FoodPay v1.22.3
- 첨부 파일: 플랫폼마다 하나씩, 아래 파일만 올린다. 같은 확장자의 파일을 두 개 이상 올리지 않는다.
  - [안드로이드] {APP_NAME}-v{버전}.apk    예: FoodPay-v1.22.3.apk
  - [윈도우] {APP_NAME}-v{버전}.exe        예: QRGitSync-v1.2.1.exe
- PLATFORMS가 둘이면 두 파일을 같은 버전, 같은 태그의 릴리즈 하나에 함께 올린다. 플랫폼별로 태그나 릴리즈를 나누지 않는다.
- 본문: 사용자가 읽을 변경 내역만 넣는다. 설치 안내, 자동 생성된 커밋 목록, Co-Authored-By 줄은 넣지 않는다.
- 버전은 항상 숫자 세 자리다. 1.2나 1.2.0-beta.1은 쓰지 않는다. 시험 배포는 버전 이름이 아니라 pre-release 표시로 구분한다.
- debug APK, ZIP, MSI, .sha256, .blockmap, 디버그 심볼은 게시하지 않는다.

# 워크플로 요구사항
1. 기존 릴리즈 워크플로가 있으면 새 파일을 만들지 말고 그 파일을 고친다. versionCode로 github.run_number를 쓰는 경우 새 파일로 옮기면 번호가 1로 돌아가 기존 사용자가 업데이트할 수 없다.
2. 기존의 버전 관리 방식, 서명 키, applicationId, 윈도우 앱의 앱 ID(appId, AppId, UpgradeCode 등)와 설치 위치는 바꾸지 않는다. 바꾸면 기존 앱이 업데이트되지 않고 따로 설치된다. versionCode는 이미 배포한 값보다 항상 커야 한다.
3. 기존 실행 방법은 유지한다. workflow_dispatch(수동 실행)에는 release_notes(변경 내역)와 prerelease(시험 배포, 기본값 false) 입력이 있어야 한다. 새로 만든다면 수동 실행만 두고, 버전도 입력받는다.
4. release_notes가 비어 있으면 마지막 커밋 메시지를 쓴다. 단, 버전 올리기용 자동 커밋은 제외한다.
5. 빌드 전에 다음을 검사하고, 문제가 있으면 원인을 알 수 있는 메시지와 함께 실패시킨다.
   - 필요한 secret이 모두 있는가
   - 버전이 숫자 세 자리인가
   - 같은 태그의 릴리즈가 MyAppStore에 이미 있는가 (덮어쓰지 않는다)
6. [안드로이드] 게시 전에 apksigner verify로 릴리즈 서명을 확인한다. 서명 키가 없을 때 debug 서명으로 대신하지 않는다.
7. [윈도우] windows-latest에서 빌드하고, bash 문법을 쓰는 단계에는 shell: bash를 지정한다.
8. [윈도우] 별도 파일이나 런타임을 따로 설치하지 않아도 되는 EXE 하나를 만든다. 지금 결과물이 ZIP이나 폴더라면 바꾸는 방법을 제안하고 나에게 확인받는다. EXE의 파일 버전과 제품 버전은 릴리즈 버전과 맞춘다.
9. [윈도우] 코드 서명은 이미 설정되어 있으면 유지하고 게시 전에 서명을 확인한다. 없으면 서명 없이 게시하고 그 사실을 알려준다. 자체 서명 인증서를 새로 만들지 않는다.
10. PLATFORMS가 둘이면 한 워크플로 안에서 다음처럼 나눈다. 한쪽 빌드가 실패하면 아무것도 게시하지 않는다.
    - 검사 job(ubuntu): 5번을 검사하고 버전과 변경 내역을 정한다. 버전을 올려 커밋한다면 여기서 한 번만 하고, 빌드 job은 모두 그 커밋을 체크아웃한다.
    - 안드로이드 빌드 job(ubuntu), 윈도우 빌드 job(windows): 결과 파일을 각각 artifact로 올린다.
    - 게시 job(ubuntu): 두 빌드 job을 needs로 기다린 뒤 artifact를 한 폴더에 모아 릴리즈를 한 번만 만든다.
11. 같은 워크플로가 겹쳐 실행되지 않도록 concurrency를 설정하고 cancel-in-progress는 false로 둔다.
12. permissions는 필요한 최소한으로 둔다.
13. 사용자 입력과 secret은 run 스크립트에 ${{ }}로 직접 넣지 말고 env를 거쳐 사용한다. secret 값을 로그에 출력하지 않는다.
14. 서명 키와 환경 파일은 secret에서 복원하고 저장소에 커밋하지 않는다.
15. 스토어 갱신 신호는 보내지 않는다. MyAppStore 저장소가 담당한다.

# 게시 단계 기준 코드
MyAppStore 게시에는 github.token을 쓸 수 없다. secret MYAPPSTORE_RELEASE_TOKEN을 사용한다.
이 토큰은 스토어 코드도 수정할 수 있으므로 게시와 중복 확인 단계의 env에만 넣고, job 전체 env에는 넣지 않는다.
APP_SLUG, APP_NAME, VERSION, PRERELEASE, NOTES_FILE, DIST_DIR(게시할 파일을 모은 폴더)은 앞 단계의 결과에 맞게 연결한다.
EXTENSIONS는 PLATFORMS에 맞춘다. android는 "apk", windows는 "exe", 둘 다면 "apk exe"다.
게시한 뒤에 파일을 따로 추가하지 않는다. 스토어가 파일이 빠진 상태로 갱신될 수 있다.

- name: Publish to MyAppStore
  shell: bash
  env:
    GH_TOKEN: ${{ secrets.MYAPPSTORE_RELEASE_TOKEN }}
    RELEASE_REPO: immh78/MyAppStore
    EXTENSIONS: "apk exe"
  run: |
    FILES=()
    for ext in $EXTENSIONS; do
      file="${DIST_DIR}/${APP_NAME}-v${VERSION}.${ext}"
      if [ ! -s "$file" ]; then
        echo "::error::게시할 파일이 없습니다: $file"
        exit 1
      fi
      FILES+=("$file")
    done
    FLAGS=(--latest)
    if [ "$PRERELEASE" = "true" ]; then
      FLAGS=(--prerelease --latest=false)
    fi
    gh release create "${APP_SLUG}-v${VERSION}" "${FILES[@]}" \
      --repo "$RELEASE_REPO" \
      --title "${APP_NAME} v${VERSION}" \
      --notes-file "$NOTES_FILE" \
      "${FLAGS[@]}"

# 기존 릴리즈 처리
- APK와 EXE는 MyAppStore에만 게시하고, 이 저장소의 Releases에는 더 이상 올리지 않는다.
- 단, 윈도우 앱의 자동 업데이트가 이 저장소의 릴리즈를 읽고 있으면 바로 옮기지 않는다. 기존 사용자가 업데이트를 받지 못하게 되므로, 전환 방법을 제안하고 나에게 확인받는다. MyAppStore는 여러 앱이 릴리즈를 공유하므로 "최신 릴리즈"를 읽는 방식(/releases/latest, electron-updater의 GitHub 설정 등)은 다른 앱의 릴리즈를 가져올 수 있어 쓸 수 없다. 태그가 {APP_SLUG}-v로 시작하는 릴리즈만 골라야 한다.
- APK와 EXE가 아닌 결과물이 있으면 지금처럼 이 저장소에 게시한다.
- 이미 게시된 릴리즈와 태그는 삭제하지 않는다.
- 앱이나 문서가 이 저장소의 릴리즈 주소를 쓰고 있으면 바꾸기 전에 나에게 알리고 확인받는다.

# MYAPPSTORE_RELEASE_TOKEN 안내
- gh를 쓸 수 있으면 gh secret list로 이 저장소에 등록되어 있는지 확인하고 결과를 알려준다. 등록되어 있으면 등록 방법은 생략한다.
- 등록되어 있지 않거나 확인할 수 없으면 아래를 실제 저장소 이름을 넣어 안내한다.
  1. 토큰이 없을 때: https://github.com/settings/personal-access-tokens/new 에서 Repository access는 immh78/MyAppStore 하나만, Contents는 Read and write로 만든다. 다른 앱에 등록한 토큰의 값을 갖고 있으면 그대로 써도 된다.
  2. gh로 등록: 별도의 터미널에서 gh secret set MYAPPSTORE_RELEASE_TOKEN --repo {소유자}/{저장소} 를 실행하고, 값을 물으면 토큰을 붙여넣는다.
  3. 웹에서 등록: https://github.com/{소유자}/{저장소}/settings/secrets/actions/new 에서 Name에 MYAPPSTORE_RELEASE_TOKEN, Secret에 토큰을 넣고 Add secret을 누른다.
- 토큰 값을 대화창에 붙여넣으라고 하지 않는다. 등록은 내가 직접 한다.

# 진행 방법
- 워크플로 문법과 셸 스크립트를 점검하고, 가능하면 로컬에서 릴리즈 빌드 명령을 확인한다. 확인하지 못한 것은 그렇다고 말한다.
- 커밋, 푸시, 워크플로 실행, secret 등록은 하지 않는다.
- 끝나면 다음을 정리해줘.
  1. 바꾼 파일과 내용
  2. MYAPPSTORE_RELEASE_TOKEN 등록 여부와 등록 방법(gh, 웹)
  3. 그 밖에 내가 등록할 secret 목록과 각각의 값을 만드는 방법
  4. 첫 시험 배포(pre-release) 실행 방법
  5. [윈도우] 코드 서명 여부와 기존 사용자의 업데이트 방법
````

## 앱별 값

`APP_SLUG`는 스토어가 앱을 구분하는 값이므로 **한 번 배포한 뒤에는 바꾸지 않습니다.**

`APP_NAME`은 파일명에도 쓰이므로 영문으로 정합니다. 스토어에 보이는 한글 이름은 스토어의 관리자 화면에서 따로 등록합니다.

`PLATFORMS`는 배포할 플랫폼입니다. 안드로이드 앱에 윈도우 버전을 추가하면 `android, windows`로 바꾸고 프롬프트를 다시 실행합니다. `APP_SLUG`는 그대로 둡니다.

### FoodPay (MyApp에서 전환)

지금은 `immh78/MyApp`에 게시하고 있고, 앱의 새 버전 확인 기능도 그 저장소를 읽습니다. 공통 프롬프트 대신 아래를 사용합니다.

```text
APK 배포 저장소를 immh78/MyApp에서 immh78/MyAppStore로 바꿔줘.

# 먼저 확인할 것
- 로컬이 원격 main의 최신 상태인지 확인하고, 뒤처져 있으면 멈추고 알려줘.
- 저장소 전체에서 MyApp, RELEASE_REPO, MYAPP_RELEASE_TOKEN을 사용하는 곳을 찾아 알려줘.

# 바꿀 것
- .github/workflows/release-apk.yml
  - RELEASE_REPO를 immh78/MyAppStore로 바꾼다.
  - secret MYAPP_RELEASE_TOKEN을 MYAPPSTORE_RELEASE_TOKEN으로 바꾼다.
  - 릴리즈 본문에서 Co-Authored-By 줄을 뺀다.
  - 빌드 전에 새 토큰이 있는지, 같은 태그의 릴리즈가 MyAppStore에 이미 있는지 검사하고 문제가 있으면 실패시킨다. 버전 커밋이 푸시된 뒤에 게시가 실패하는 일을 막기 위해서다.
  - 주석의 저장소 이름과 설명을 맞춘다.
- .env.example과 최신 버전 확인 API(src/app/api/latest-version/route.ts)의 저장소 관련 주석을 맞춘다.

# 바꾸지 않을 것
- APP_SLUG(foodpay), APP_NAME(FoodPay), 태그와 파일명 형식, 버전 올리기 방식, 서명 키, applicationId
- MyApp에 있는 기존 릴리즈

# MYAPPSTORE_RELEASE_TOKEN 안내
- gh를 쓸 수 있으면 gh secret list로 이 저장소에 등록되어 있는지 확인하고 결과를 알려준다. 등록되어 있으면 등록 방법은 생략한다.
- 등록되어 있지 않거나 확인할 수 없으면 아래를 실제 저장소 이름을 넣어 안내한다.
  1. 토큰이 없을 때: https://github.com/settings/personal-access-tokens/new 에서 Repository access는 immh78/MyAppStore 하나만, Contents는 Read and write로 만든다. 다른 앱에 등록한 토큰의 값을 갖고 있으면 그대로 써도 된다.
  2. gh로 등록: 별도의 터미널에서 gh secret set MYAPPSTORE_RELEASE_TOKEN --repo {소유자}/{저장소} 를 실행하고, 값을 물으면 토큰을 붙여넣는다.
  3. 웹에서 등록: https://github.com/{소유자}/{저장소}/settings/secrets/actions/new 에서 Name에 MYAPPSTORE_RELEASE_TOKEN, Secret에 토큰을 넣고 Add secret을 누른다.
- 토큰 값을 대화창에 붙여넣으라고 하지 않는다. 등록은 내가 직접 한다.

# 진행 방법
- 커밋, 푸시, 워크플로 실행, secret 등록, 배포 환경 변수 변경은 하지 않는다.
- 끝나면 바꾼 내용과 내가 할 일을 순서대로 정리해줘.
```

전환은 다음 순서로 진행합니다. 순서가 바뀌면 앱이 새 버전을 찾지 못합니다.

1. FoodPay 저장소에 `MYAPPSTORE_RELEASE_TOKEN`을 등록하고 변경 내용을 푸시합니다.
2. 워크플로를 실행해 MyAppStore에 정식 버전을 게시합니다.
3. FoodPay 웹의 배포 환경 변수 `RELEASE_REPO`를 `MyAppStore`로 바꾸고 다시 배포합니다.
4. 휴대폰에서 새 버전 안내와 다운로드가 되는지 확인합니다.
5. 확인이 끝나면 `MYAPP_RELEASE_TOKEN` secret과 해당 토큰을 폐기합니다.

기존 릴리즈는 MyApp에 그대로 두므로, 스토어의 FoodPay 버전 이력은 전환 이후 버전부터 시작합니다.

### NotifyOn

```text
- APP_SLUG: notifyon
- APP_NAME: NotifyOn
- PLATFORMS: android
- 참고: versionCode가 github.run_number이므로 기존 release.yml을 그대로 고칠 것. 지금은 본문에 설치 안내와 자동 생성 노트가 들어가므로 변경 내역만 남길 것. 1.0.0-beta.1 같은 버전으로 pre-release를 구분하던 방식은 입력값으로 바꿀 것.
```

### QRSend

```text
- APP_SLUG: qrsend
- APP_NAME: QRSend
- PLATFORMS: android, windows
- 참고: 안드로이드 프로젝트는 android/에 있고, 한 워크플로가 PC 앱과 APK를 함께 빌드한다. 지금은 APK만 MyAppStore에 게시하므로, PC 앱의 EXE도 같은 릴리즈에 함께 게시하도록 바꿀 것. PC 앱에 자동 업데이트나 새 버전 확인 기능이 있으면 이 저장소의 릴리즈를 읽는지 먼저 확인할 것. versionCode가 github.run_number이므로 워크플로 파일을 나누지 말 것. 바코드 처리에 쓰는 libcimbar(MPL-2.0)의 라이선스와 소스 안내는 MyAppStore 릴리즈 본문 끝에도 한 줄로 남길 것.
```

### QRGitSync

```text
- APP_SLUG: qrgitsync
- APP_NAME: QRGitSync
- PLATFORMS: android, windows
- 참고: 안드로이드 프로젝트는 android/에 있고, 한 워크플로가 PC 앱과 APK를 함께 빌드한다. 지금은 APK만 MyAppStore에 게시하므로, PC 앱의 EXE도 같은 릴리즈에 함께 게시하도록 바꿀 것. PC 앱에 자동 업데이트나 새 버전 확인 기능이 있으면 이 저장소의 릴리즈를 읽는지 먼저 확인할 것. versionCode가 github.run_number이므로 워크플로 파일을 나누지 말 것. 바코드 처리에 쓰는 libcimbar(MPL-2.0)의 라이선스와 소스 안내는 MyAppStore 릴리즈 본문 끝에도 한 줄로 남길 것.
```

### family-find (가족 위치)

```text
- APP_SLUG: family-find
- APP_NAME: FamilyFind
- PLATFORMS: android
- 참고: versionCode가 github.run_number이므로 기존 release.yml을 그대로 고칠 것. google-services.json과 NCP_CLIENT_ID를 secret에서 받는 기존 방식을 유지할 것.
```

### site-manager-app (사이트 관리)

```text
- APP_SLUG: site-manager
- APP_NAME: SiteManager
- PLATFORMS: android
- 참고: 서명 secret 이름이 SIGNING_으로 시작한다. 수동 실행은 지금 버전이 0.0.0-ci.N이고 빌드만 하므로, 버전을 입력받아 게시까지 할 수 있게 할 것. .sha256 파일은 MyAppStore에 올리지 말 것. versionCode 계산 방식은 유지할 것.
```

### tplus-widget (tplus 잔여량)

```text
- APP_SLUG: tplus-widget
- APP_NAME: TplusWidget
- PLATFORMS: android
- 참고: 워크플로 파일은 android.yml이다. 버전이 1.0.{실행 번호}이고 versionCode도 실행 번호이므로 기존 파일과 버전 방식을 유지할 것. 지금은 main에 푸시할 때마다 릴리즈가 게시되므로, 푸시와 PR에서는 빌드만 하고 게시는 수동 실행에서만 할 것. 서명 키가 없으면 debug APK를 대신 올리는 동작은 없앨 것. debug APK는 게시하지 말 것.
```

### ForwardNotify

```text
- APP_SLUG: forward-notify
- APP_NAME: ForwardNotify
- PLATFORMS: android
- 참고: 기본 브랜치가 master다. build.gradle.kts의 버전을 올리고 커밋하는 기존 방식을 유지할 것. applicationId가 NoticeSaveDB와 같은 com.noticesavedb.app이므로, 다른 작업 전에 의도한 것인지 나에게 확인할 것.
```

### NoticeSaveDB

```text
- APP_SLUG: notice-save-db
- APP_NAME: NoticeSaveDB
- PLATFORMS: android
- 참고: 버전은 build.gradle.kts에 적힌 값을 사용한다. debug APK도 함께 빌드하지만 게시하지 말 것. 서명 secret이 아직 하나도 등록되어 있지 않으므로 필요한 목록을 알려줄 것. applicationId가 ForwardNotify와 같은 com.noticesavedb.app이므로, 다른 작업 전에 의도한 것인지 나에게 확인할 것.
```

### 새 앱

```text
- APP_SLUG: {소문자 영문, 숫자, 하이픈. 다른 앱과 겹치지 않게}
- APP_NAME: {영문 앱 이름, 공백 없음}
- PLATFORMS: {android / windows / android, windows}
- 참고: 릴리즈 워크플로와 안드로이드 서명 설정이 없으면 새로 만들 것. 서명 키는 직접 만들지 말고 만드는 명령을 알려줄 것.
```

> 안드로이드 서명 키를 잃어버리면 기존 사용자가 앱을 업데이트할 수 없습니다. 키 파일과 비밀번호는 저장소가 아닌 안전한 곳에 백업하세요.
