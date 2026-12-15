# 명성비전교회 쇼츠 제작 PC

대상은 msvch.org와 Windows x64 PC 한 대다. 기존 GitHub 제작 경로는 초기값으로 유지하며, [쇼츠 관리 화면](https://msvch.org/admin/shorts)의 새 제작 경로 설정은 **이후 생성되는 요청**에만 적용된다.

## 교회 PC 준비

1. 웹 운영자는 새 쇼츠 DB 마이그레이션과 웹 코드를 적용한 뒤 관리자 화면을 연다.
2. 교회 PC의 담당 Windows 계정으로 설치 파일을 실행하고 **PC 사전 점검**을 누른다. 등록 정보 없이 한국어 샘플 전사와 세로 영상 렌더링을 시험한다. CUDA 실패 시 CPU로 다시 검사한다. 결과는 화면과 `%LOCALAPPDATA%\MsvchShorts\check.log`에서 확인한다. 통과 후 관리자 화면에서 10분 동안 유효한 등록 코드를 발급한다.
3. 등록 코드와 OpenAI API 키를 설치 화면에 입력한다. 등록이 끝나면 해당 계정이 Windows에 로그인할 때 자동 실행한다. 기기 토큰과 OpenAI 키는 현재 Windows 사용자에 묶어 암호화한다.
4. 웹에서 교회 PC가 연결됐는지 확인한다. **설교 1건 시험**을 선택하고 대상 ID를 저장한 뒤 그 설교의 **제작** 또는 **다시 제작**을 누른다. 11월 29일 시험 설교의 YouTube ID는 `mm4mx1i4HzM`이다. 교회 PC가 홈페이지에 등록된 YouTube 영상의 원본을 자동으로 받는다.

## 교체와 검수

1. 교체 전 GitHub 러너의 온라인 상태를 확인하고 새 제작 경로를 **기존 GitHub**로 바꾼다. 불가능하면 교체를 보류한다. 기존 PC의 대기·진행 작업이 끝나거나 취소된 것을 확인한다.
2. 새 PC의 사전 점검을 마친 후 기존 PC의 자동 실행을 끄고 로그아웃한다. 관리자 화면에서 연결을 해제하고 새 코드로 설치한다. 같은 PC에 재설치할 때도 기존 워커를 먼저 종료한다. 기존 인증 파일은 옮기지 않는다.
3. 재로그인 후 연결과 첫 시험 제작을 확인한다. 두 번째 설교는 **기존 GitHub**로 바꿨다가 **설교 1건 시험**을 다시 선택해 새 영상 ID를 입력한다. 두 건 모두 새 PC의 worker.log에서 작업 실행을 확인한 후 전체 경로를 전환한다.

전사는 매번 CUDA를 먼저 시도한다. GPU 실행 오류가 나면 같은 WAV로 CPU를 한 번 시도한다. CPU 고정이 필요하면 설치 버전 폴더의 settings.json에서 speechMode를 cpu로 바꾸고 재로그인한다. auto로 복구할 수 있다. 로그의 progress는 처리한 음성 위치와 전체 길이(초)다.

- 완료 MP4는 기존 경로 규칙인 `shorts/{jobId}/{attemptId}/` 아래의 임대별 경로에 들어간다. 관리자 미리보기는 기존 CDN 설정을 쓴다. 발행 시험은 운영 계정 공개 없이 기존 예약 게시의 `dry-run`으로 실행한다.
- 첫 설교와 별도 설교 한 편에서 컷 경계, 자막 싱크, 인물과 슬라이드 구도, 진행 단계와 후보 부족 안내를 확인한다. 현재 템플릿은 가로 원본에 전체 프레임을 보이는 구도, 세로 원본에 화면을 채우는 구도를 사용한다.
- 화면을 새로고침하거나 웹 브라우저를 닫아도 제작은 PC에서 진행된다. Windows 로그아웃·절전·종료 시에는 대기하고 다시 연결하면 처리한다.
- 장애가 있으면 새 제작 경로를 **기존 GitHub**로 되돌린다. 이미 PC에 배정된 작업은 관리자 화면에서 취소하거나 종료를 기다린다. 같은 시도를 GitHub에서 실행하지 않는다. 이미 생성한 검수본과 게시 기록은 남는다.
- PC 로그는 `%LOCALAPPDATA%\MsvchShorts\versions\<설치버전>\worker.log`에 있다. 키와 토큰은 로그에 기록하지 않는다. 이전 설치 버전으로 돌아갈 경우 현재 기기 연결을 해제한 뒤, 이전 설치 파일을 새 등록 코드로 다시 연결한다.

## 설치 파일 빌드

GPU 포함 빌드는 별도 폴더에 `python -m pip install --no-deps --target D:\shorts\gpu nvidia-cublas-cu12==12.8.4.1`로 준비하고 prepare-runtime.py에 `--cublas D:\shorts\gpu`를 전달한다. 두 cuBLAS DLL과 라이선스가 runtime/cuda에 포함된다. 빌드 후 `--verify`로 압축 해제를 확인하고, 새 계정에서 사전 점검을 실행한다.

`prepare-runtime.py`에는 검증한 실제 Node, FFmpeg, FFprobe, Chrome Headless Shell, HyperFrames, Whisper 모델 및 글꼴·GSAP 경로를 전달한다. 지정한 Python의 faster-whisper·yt-dlp 의존성과 각 버전이 새 런타임 폴더에 복사된다. 사용할 구성별 라이선스와 고지문을 모은 파일을 `--notices`로 넘긴다. 동봉된 EJS가 없으면 yt-dlp가 필요한 스크립트를 공식 GitHub 저장소에서 받아 동봉된 Node로 실행한다. 운영 전 실제 설교 다운로드를 확인한다.

```powershell
.\build-windows.ps1 -RuntimeKit D:\shorts\runtime-kit -Output D:\shorts\MsvchShortsSetup-x64.exe -Version 0.1.0
```

패키지에는 구성 파일별 SHA-256 목록과 Python 패키지 버전이 들어간다. 모델을 포함한 전체 패키지는 크므로 빌드·설치 전 디스크 여유 공간을 확인한다. 교회 PC에서 모델 로드·샘플 렌더링·OpenAI 모델 권한·기기 연결이 통과한 설치본을 운영에 사용한다.
