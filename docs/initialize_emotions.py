import json
import urllib.error
import urllib.request


# ========================================
# CONFIGURATION
# ========================================

API_BASE_URL = "http://127.0.0.1:8000"

EMOTIONS = [
    ("快樂", 0.9),
    ("愉悅", 0.8),
    ("興奮", 0.9),
    ("感動", 0.8),
    ("滿足", 0.7),
    ("放鬆", 0.6),
    ("平靜", 0.3),
    ("期待", 0.6),
    ("好奇", 0.4),
    ("普通", 0.0),
    ("困惑", -0.2),
    ("疲憊", -0.3),
    ("擔憂", -0.5),
    ("焦慮", -0.7),
    ("緊張", -0.5),
    ("失望", -0.6),
    ("難過", -0.8),
    ("孤單", -0.7),
    ("生氣", -0.8),
    ("沮喪", -0.9)
]


# ========================================
# API REQUEST
# ========================================

def api_request(method, endpoint, payload=None):
    url = f"{API_BASE_URL}{endpoint}"

    headers = {
        "Content-Type": "application/json"
    }

    data = None

    if payload is not None:
        data = json.dumps(
            payload,
            ensure_ascii=False
        ).encode("utf-8")

    request = urllib.request.Request(
        url,
        data=data,
        headers=headers,
        method=method
    )

    try:
        with urllib.request.urlopen(request) as response:
            result = response.read().decode("utf-8")

            if not result:
                return None

            return json.loads(result)

    except urllib.error.HTTPError as error:
        detail = error.read().decode("utf-8")

        raise RuntimeError(
            f"API 請求失敗：{endpoint}\n"
            f"HTTP 狀態碼：{error.code}\n"
            f"錯誤內容：{detail}"
        )

    except urllib.error.URLError as error:
        raise RuntimeError(
            "無法連接 EmotiEcho 後端。\n"
            "請先啟動 FastAPI 伺服器。\n"
            f"詳細資訊：{error}"
        )


# ========================================
# EXTRACT EMOTION LIST
# ========================================

def extract_emotions(response):
    if isinstance(response, list):
        return response

    if isinstance(response, dict):
        if isinstance(response.get("items"), list):
            return response["items"]

        if isinstance(response.get("data"), list):
            return response["data"]

        if isinstance(response.get("data"), dict):
            data = response["data"]

            if isinstance(data.get("items"), list):
                return data["items"]

    raise ValueError(
        "無法辨識情緒 API 回傳格式，"
        "請檢查 /emotions/ 的回傳內容。"
    )


# ========================================
# INITIALIZE EMOTIONS
# ========================================

def initialize_emotions():
    print("=" * 45)
    print("EmotiEcho 情緒資料初始化")
    print("=" * 45)

    print("\n正在讀取現有情緒……")

    response = api_request(
        "GET",
        "/emotions/"
    )

    existing_emotions = extract_emotions(response)

    existing_names = {
        emotion["name"]
        for emotion in existing_emotions
    }

    print(
        f"目前資料庫已有 "
        f"{len(existing_emotions)} 種情緒。"
    )

    added_count = 0
    skipped_count = 0

    print("\n開始檢查及新增情緒……\n")

    for name, score in EMOTIONS:

        if name in existing_names:
            print(f"[略過] {name} 已存在")
            skipped_count += 1
            continue

        payload = {
            "name": name,
            "sentiment_score": score
        }

        api_request(
            "POST",
            "/emotions/",
            payload
        )

        print(
            f"[新增] {name} "
            f"({score:+.1f})"
        )

        added_count += 1
        existing_names.add(name)

    print("\n" + "=" * 45)
    print("情緒資料初始化完成！")
    print("=" * 45)

    print(f"本次新增：{added_count} 種")
    print(f"原有略過：{skipped_count} 種")
    print(f"目前總數：{len(existing_names)} 種")


# ========================================
# MAIN
# ========================================

if __name__ == "__main__":
    try:
        initialize_emotions()

    except Exception as error:
        print("\n初始化失敗！")
        print(error)
