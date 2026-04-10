# KAIST MFM — 제조 비전 기반 품질 검사 데모

전시용 정적 웹앱. 사전 annotation 기반 추론 시뮬레이션으로, 백엔드 없이 동작합니다.

## 빠른 시작

```bash
npm install

# (선택A) 실제 데이터 사용 시:
#   1. public/datasets/ 아래에 Camera1/, Camera2/, Camera3/ 폴더 배치
#   2. 최적화 이미지 생성 & 매니페스트 빌드
npm run prepare-assets
npm run build-manifest

# (선택B) 데모 데이터로 테스트:
node scripts/generate-demo-data.mjs

# 개발 서버
npm run dev

# 프로덕션 빌드
npm run build
npm run preview
```

## 데이터 구조

```
public/datasets/
  Camera1/
    Data/
      Images/
        Normal/    ← 정상 이미지 (.jpg/.JPG/.png)
        Anomaly/   ← 불량 이미지
      Masks/
        Anomaly/   ← 이진 마스크 PNG (픽셀값 > 0 = 결함)
    image_anno.csv ← 선택사항
```

### image_anno.csv 형식

| 컬럼 | 설명 |
|------|------|
| image | 이미지 경로 (Camera1/Data/Images/... 또는 Data/Images/...) |
| label | `normal` 또는 결함 유형 (예: `incomplete welding`) |
| mask  | 마스크 경로 (anomaly만) |

CSV가 없으면 디렉토리 구조에서 자동 추론합니다.

## 스크립트

| 명령 | 설명 |
|------|------|
| `npm run prepare-assets` | 썸네일(256px) + 디스플레이(1024px) 최적화 이미지 생성 |
| `npm run build-manifest` | manifest.json 생성 (bbox 계산 포함) |
| `npm run dev` | 개발 서버 |
| `npm run build` | 정적 빌드 → `dist/` |

## 배포

### Vercel
1. GitHub에 push
2. Vercel에서 import
3. Build Command: `npm run build`
4. Output Directory: `dist`
5. 별도 설정 불필요 (base: `./` 이미 설정됨)

### GitHub Pages
1. `npm run build`
2. `dist/` 폴더를 gh-pages 브랜치에 배포
3. 또는 GitHub Actions로 자동화

### iframe 임베딩
```html
<iframe src="https://your-domain.com/" width="1920" height="1080"
        style="border:none" allow="fullscreen"></iframe>
```
- CSP/X-Frame-Options 제한 없음
- 상대 경로 기반이므로 서브 디렉토리 배포도 가능

## 키보드 단축키

| 키 | 기능 |
|----|------|
| 1/2/3 | 카메라 전환 |
| R | 샘플 새로고침 |
| F | 전체화면 |

## 구조 설계 근거

- **정적 매니페스트**: 브라우저에서 디렉토리 스캔 불가 → 빌드타임 JSON 생성
- **이미지 최적화 분리**: 원본 1800장+ 대응, thumb/display 2단계
- **서비스 레이어 분리**: `simulateInference()` → 추후 실제 API로 교체 용이
- **Canvas 기반 오버레이**: object-fit contain 좌표 변환 정확도 보장

## 실제 API 연동 방법

`src/services/inference.ts`에서 `simulateInference`를 실제 API 호출로 교체:

```typescript
export async function realInference(sample: SampleItem): Promise<InferenceResult> {
  const res = await fetch('https://api.example.com/infer', {
    method: 'POST',
    body: JSON.stringify({ image: sample.imagePath }),
  })
  const data = await res.json()
  return { sample, status: data.status, displayLabel: data.label, boxes: data.boxes }
}
```
