#!/bin/bash
# 현장사진 자동 분류 (맥미니용) v3 — HN28 현장사진 앱 파일명 인식, 착공(2026-11-03) 전 사진·하위 폴더 제외 — Antigravity CLI(agy) + 구글 드라이브 데스크톱
# 사용: ./photo_sort.sh            (한 번에 최대 MAX장 처리)
#       MAX=5 ./photo_sort.sh      (처리 장수 조정)
set -u
# cron/launchd에서도 agy·jq를 찾도록 경로 지정
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
export LANG=ko_KR.UTF-8

# ===== 1. 경로 설정 (본인 환경에 맞게 한 번만 수정) =====
GD="$(ls -d "$HOME"/Library/CloudStorage/GoogleDrive-* 2>/dev/null | head -1)"   # 구글 드라이브 위치 자동 찾기
BASE="$GD/내 드라이브/Work/호남고속선/08_현장사진·드론"
SRC="$BASE/현장사진_업로드"                          # 직원들이 폰으로 올리는 폴더
DST="$BASE/현장사진_분류"                            # 분류 결과 폴더
HERE="$(cd "$(dirname "$0")" && pwd)"
SITES="$HERE/sites.csv"                             # 개소별 위도·경도 (출입구 기준 권장)
SCHEMA="$HERE/photo_schema.json"
LOG="$DST/_분류기록.csv"
MAX="${MAX:-20}"                                    # 한 번에 처리할 최대 장수 (사용량 절약)
WORK="$HOME/command-center/_photo_work"             # 판독용 임시 폴더 (영문 경로)
DEBUG_DIR="$HERE/_debug"                            # agy 원본 응답·경고 저장
mkdir -p "$WORK" "$DEBUG_DIR"

[ -d "$SRC" ] || { echo "업로드 폴더를 찾을 수 없음: $SRC"; exit 1; }
mkdir -p "$DST/_확인필요"
[ -f "$LOG" ] || echo "처리시각,원본,개소,분류,공종,출입구,설명,신뢰도,GPS개소,거리m,보인것,저장경로" > "$LOG"

# ===== 2. GPS로 가장 가까운 개소 찾기 (sites.csv에 좌표가 있을 때만) =====
nearest_site() {  # $1=위도 $2=경도 → "개소 거리m"
  awk -F, -v la="$1" -v lo="$2" 'NR>1 && $2!="" {
      dy=($2-la)*111000; dx=($3-lo)*111000*cos(la*3.14159/180);
      d=sqrt(dx*dx+dy*dy); if(best==""||d<best){best=d; s=$1} }
      END { if(s!="") printf "%s %d", s, best }' "$SITES"
}

n=0
# v3: 업로드 폴더 바로 아래 사진만 본다(폰 동기화 앱이 만든 하위 폴더 Ebc·sceneofToEBC 등은 건드리지 않음)
START_DAY="${START_DAY:-20261103}"                 # 착공일. 이보다 앞서 찍은 사진은 분류하지 않음
find "$SRC" -maxdepth 1 -type f \( -iname '*.jpg' -o -iname '*.jpeg' -o -iname '*.heic' -o -iname '*.png' \) -print0 |
while IFS= read -r -d '' f; do
  [ "$n" -ge "$MAX" ] && break
  n=$((n+1))
  name="$(basename "$f")"
  # 착공 전 사진은 건너뜀(파일 이름 앞 8자리 날짜 기준, 날짜 없는 이름은 그대로 처리)
  fday="$(echo "$name" | sed -nE 's/^([0-9]{8})_.*/\1/p')"
  if [ -n "$fday" ] && [ "$fday" -lt "$START_DAY" ]; then n=$((n-1)); continue; fi

  # 촬영일·GPS (맥 기본 메타데이터 mdls 사용)
  shot="$(mdls -raw -name kMDItemContentCreationDate "$f" 2>/dev/null | cut -c1-10)"
  [ "$shot" = "(null)" ] || [ -z "$shot" ] && shot="$(date +%Y-%m-%d)"
  lat="$(mdls -raw -name kMDItemLatitude "$f" 2>/dev/null)"
  lon="$(mdls -raw -name kMDItemLongitude "$f" 2>/dev/null)"
  gps_site=""; gps_dist=""
  if [ "$lat" != "(null)" ] && [ -n "$lat" ]; then
    read -r gps_site gps_dist <<< "$(nearest_site "$lat" "$lon")"
  fi
  # 현장사진 앱(HN28)으로 찍은 사진: 파일명에 개소가 들어 있음 (예: 20261209_132410_13번_공사전_N35.22401_E126.77101.jpg)
  app_site="$(echo "$name" | sed -nE 's/^[0-9]{8}_[0-9]{6}_([0-9]{2}(~[0-9]{2})?번)_.*/\1/p')"
  if [ -n "$app_site" ]; then gps_site="$app_site"; gps_dist=0; fi
  if [ -z "$gps_site" ]; then  # mdls가 위치를 못 읽으면 파일명 좌표 사용
    flat="$(echo "$name" | sed -nE 's/.*_N([0-9.]+)_E([0-9.]+)\.jpg$/\1 \2/p')"
    [ -n "$flat" ] && read -r gps_site gps_dist <<< "$(nearest_site ${flat})"
  fi
  hint="GPS 정보 없음"
  [ -n "$gps_site" ] && hint="GPS상 가장 가까운 개소는 ${gps_site} (약 ${gps_dist}m)"

  # 판독용 복사본: 영문 경로, JPEG 변환(HEIC 포함), 긴 변 1600px (맥 기본 sips)
  rm -f "$WORK"/*
  sips -s format jpeg -Z 1600 "$f" --out "$WORK/photo.jpg" >/dev/null 2>&1 || cp "$f" "$WORK/photo.jpg"

  prompt="호남고속선 재해예방공사 현장사진 분류. 현재 폴더의 photo.jpg 이미지를 반드시 직접 열어서 보고 판단해.
사진을 열지 못했으면 image_opened=false로 하고 추측하지 마.
seen에는 사진에 실제로 보이는 것을 5가지 이상 적어.
촬영일: $shot. $hint.
- category는 출입구(현장 진입로·출입문·가도 입구), 공사전, 공사중, 공사후, 안전(안전시설·TBM·감시자), 자재장비, 측량, 기타 중 하나.
- 진입로나 출입구가 보이면 is_entrance=true.
- site는 01번~27번 형식(23·24번은 23~24번). GPS 힌트를 우선하되 표지판·현수막 글씨와 다르면 사진 내용을 따르고 confidence를 낮춰.
- caption은 사진대지에 그대로 쓸 한 줄 설명."

  dbg="$DEBUG_DIR/${name%.*}"
  out="$(cd "$WORK" && agy -p "$prompt" --output-format json \
          --json-schema "$SCHEMA" --print-timeout 3m 2>"$dbg.stderr.txt")"
  rc=$?
  echo "$out" > "$dbg.json"
  if [ $rc -ne 0 ] || [ -z "$out" ]; then
    echo "실패(사용량 한도 또는 오류) — 다음 실행 때 다시 시도: $name (경고: $dbg.stderr.txt)"; break
  fi
  r="$(echo "$out" | jq -c '.structured_output // (.response|fromjson?)')"
  opened="$(echo "$r" | jq -r '.image_opened // false')"
  seen="$(echo "$r" | jq -r '.seen // ""' | tr ',' ' ')"
  if [ "$opened" != "true" ]; then
    echo "[$n] $name → agy가 사진을 열지 못함. 파일은 그대로 둠. 확인: $dbg.stderr.txt"; break
  fi
  site="$(echo "$r" | jq -r '.site // "미상"')"
  cat_="$(echo "$r" | jq -r '.category // "기타"')"
  work="$(echo "$r" | jq -r '.work_type // ""')"
  ent="$(echo "$r" | jq -r '.is_entrance // false')"
  cap="$(echo "$r" | jq -r '.caption // ""' | tr ',' ' ')"
  conf="$(echo "$r" | jq -r '.confidence // 0')"

  # AI가 개소를 모르지만 GPS상 1km 이내 개소가 있으면 GPS 개소 사용
  if [ "$site" = "미상" ] && [ -n "$gps_site" ] && [ "${gps_dist:-99999}" -le 1000 ]; then
    site="$gps_site"
  fi

  # 신뢰도 0.6 미만이거나 개소 미상이면 _확인필요로
  if [ "$site" = "미상" ] || awk "BEGIN{exit !($conf < 0.6)}"; then
    dir="$DST/_확인필요"
  else
    dir="$DST/$site/$shot"
  fi
  mkdir -p "$dir"
  newname="${cat_}_${name}"
  mv -n "$f" "$dir/$newname"
  echo "$(date '+%F %T'),$name,$site,$cat_,$work,$ent,$cap,$conf,$gps_site,$gps_dist,$seen,$dir/$newname" >> "$LOG"
  echo "[$n] $name → $site / $cat_ ($conf) | 보인 것: $seen"
done
