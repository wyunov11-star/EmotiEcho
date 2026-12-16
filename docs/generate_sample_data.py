import random
import requests
from datetime import date, datetime, timedelta, time


# ========================================
# CONFIGURATION
# ========================================

API_BASE_URL = "http://127.0.0.1:8000"

START_DATE = date(2026, 11, 1)
END_DATE = date(2026, 12, 17)

random.seed(20261217)


# ========================================
# EMOTION DATA
# ========================================

EMOTIONS = {}


def load_emotions():
    """Load available emotions from the backend."""

    global EMOTIONS

    response = requests.get(
        f"{API_BASE_URL}/emotions/",
        timeout=30
    )
    response.raise_for_status()

    data = extract_list(response.json())

    if not data:
        raise RuntimeError("資料庫中沒有任何情緒資料。")

    EMOTIONS = {
        item["name"]: {
            "id": item["id"],
            "sentiment_score": float(item["sentiment_score"])
        }
        for item in data
    }

    print(f"已載入 {len(EMOTIONS)} 種情緒。")


# ========================================
# RESPONSE HELPERS
# ========================================

def extract_list(data):
    """Extract list data from different API response formats."""

    if isinstance(data, list):
        return data

    if isinstance(data, dict):
        for key in ("items", "data", "results"):
            value = data.get(key)

            if isinstance(value, list):
                return value

            if isinstance(value, dict):
                nested = extract_list(value)

                if nested:
                    return nested

    return []


def parse_date(value):
    """Convert an ISO date or datetime string into date."""

    if not value:
        return None

    try:
        return datetime.fromisoformat(
            str(value).replace("Z", "+00:00")
        ).date()
    except ValueError:
        try:
            return date.fromisoformat(str(value)[:10])
        except ValueError:
            return None


def get_response_id(response):
    """Extract the created record ID."""

    data = response.json()

    if isinstance(data, dict):
        if "id" in data:
            return data["id"]

        if isinstance(data.get("data"), dict):
            return data["data"].get("id")

    raise RuntimeError(
        f"API 沒有回傳資料 ID：{data}"
    )


def post_record(endpoint, payload):
    """Create a record through the API."""

    response = requests.post(
        f"{API_BASE_URL}{endpoint}",
        json=payload,
        timeout=30
    )

    if not response.ok:
        raise RuntimeError(
            f"POST {endpoint} 失敗\n"
            f"HTTP 狀態碼：{response.status_code}\n"
            f"錯誤內容：{response.text}"
        )

    return response


# ========================================
# LOAD EXISTING RECORDS
# ========================================

def load_existing_records(endpoint):
    """Load existing records from an API endpoint."""

    response = requests.get(
        f"{API_BASE_URL}{endpoint}",
        timeout=30
    )
    response.raise_for_status()

    return extract_list(response.json())


def load_existing_dates():
    """Load existing dates and sleep record IDs."""

    print("\n正在檢查資料庫中已存在的紀錄...")

    events = load_existing_records("/daily-events/")
    reviews = load_existing_records("/daytime-reviews/")
    dreams = load_existing_records("/dreams/")
    sleeps = load_existing_records("/sleep-records/")

    existing = {
        "events": set(),
        "reviews": set(),
        "dreams": set(),
        "sleep_ids": {}
    }

    for item in events:
        event_date = parse_date(item.get("event_time"))

        if event_date:
            existing["events"].add(event_date)

    for item in reviews:
        review_date = parse_date(item.get("review_date"))

        if review_date:
            existing["reviews"].add(review_date)

    for item in dreams:
        dream_date = parse_date(item.get("dream_date"))

        if dream_date:
            existing["dreams"].add(dream_date)

    for item in sleeps:
        sleep_end_date = parse_date(item.get("sleep_end"))
        sleep_id = item.get("id")

        if sleep_end_date and sleep_id is not None:
            existing["sleep_ids"][sleep_end_date] = sleep_id

    print(
        f"已存在日常事件日期：{len(existing['events'])} 天"
    )
    print(
        f"已存在日間回顧日期：{len(existing['reviews'])} 天"
    )
    print(
        f"已存在夢境日期：{len(existing['dreams'])} 天"
    )
    print(
        f"已存在睡眠紀錄日期：{len(existing['sleep_ids'])} 天"
    )

    return existing


# ========================================
# EMOTION HELPERS
# ========================================

def get_emotion_id(name):
    return EMOTIONS[name]["id"]


def get_emotion_score(name):
    return EMOTIONS[name]["sentiment_score"]


def find_emotion(target_score):
    """Find an emotion with a sentiment score close to the target."""

    available = list(EMOTIONS.items())

    available.sort(
        key=lambda item: abs(
            item[1]["sentiment_score"] - target_score
        )
    )

    candidates = available[:5]

    name, _ = random.choice(candidates)

    return name


def create_emotion_entry(name, intensity):
    return {
        "emotion_id": get_emotion_id(name),
        "intensity": max(0, min(10, int(intensity)))
    }


def generate_emotions(mood, count=2):
    """Generate multiple emotions for one record."""

    result = []
    used = set()

    for _ in range(count):
        target = mood + random.uniform(-0.45, 0.45)
        name = find_emotion(max(-1, min(1, target)))

        if name in used:
            continue

        used.add(name)

        result.append(
            create_emotion_entry(
                name,
                random.randint(3, 10)
            )
        )

    if not result:
        name = find_emotion(mood)
        result.append(
            create_emotion_entry(name, random.randint(3, 10))
        )

    return result


# ========================================
# DAILY MOOD
# ========================================

def get_daily_mood(day_index, total_days):
    """Create a gradually changing emotional trend."""

    import math

    progress = day_index / max(1, total_days - 1)

    mood = (
        0.12
        + 0.38 * math.sin(progress * math.pi * 2)
        + random.uniform(-0.25, 0.25)
    )

    return max(-0.85, min(0.85, mood))


# ========================================
# DAILY EVENT CONTENT
# ========================================

EVENT_TEMPLATES = [
    {
        "title": "和朋友一起吃飯",
        "description": "今天和朋友約在熟悉的餐廳吃飯。大家聊了最近的生活、課業和一些有趣的事情，原本只是簡單的聚餐，卻讓我覺得心情放鬆不少。",
        "mood": 0.65
    },
    {
        "title": "完成課程作業",
        "description": "今天花了不少時間整理課堂資料，反覆修改內容後，終於完成原本預計要交的作業。雖然過程有些疲累，但完成後還是有一種踏實感。",
        "mood": 0.55
    },
    {
        "title": "遇到繁重的課業",
        "description": "今天待完成的事情比預期多，幾項作業和報告的期限也逐漸接近。一直在不同任務之間切換，感覺時間不太夠用。",
        "mood": -0.45
    },
    {
        "title": "享受一個人的休息時間",
        "description": "今天沒有安排太多活動，回到家後便讓自己休息了一段時間。聽音樂、看看影片，暫時不去想還沒完成的事情。",
        "mood": 0.55
    },
    {
        "title": "和家人聊天",
        "description": "今天和家人聊了一些最近發生的事情，也聽了他們分享生活中的小事。雖然沒有特別重要的話題，但這樣的互動讓我感到安心。",
        "mood": 0.60
    },
    {
        "title": "早上起床有些困難",
        "description": "今天早上醒來時仍然覺得很累，花了一些時間才真正清醒。整個上午的精神都不太集中，做事情的速度也比平常慢。",
        "mood": -0.40
    },
    {
        "title": "嘗試新的事物",
        "description": "今天接觸了一件之前沒有嘗試過的事情。一開始不太確定自己能不能做好，但實際開始後發現過程比想像中有趣，也學到了一些新的東西。",
        "mood": 0.70
    },
    {
        "title": "遇到不順利的事情",
        "description": "今天有些事情沒有按照原本的計畫進行，過程中也出現幾個意料之外的問題。雖然最後有想辦法處理，但還是花了不少心力。",
        "mood": -0.60
    },
    {
        "title": "完成原本拖延的工作",
        "description": "今天終於開始處理之前一直拖著沒有完成的事情。原本覺得很麻煩，但實際完成後發現沒有想像中困難，也讓心裡少了一件掛念的事。",
        "mood": 0.65
    },
    {
        "title": "在外面散步",
        "description": "今天抽空到外面走了一段路，沿途觀察周圍的環境。沒有特別設定目的地，只是想離開室內一會兒，讓自己換個心情。",
        "mood": 0.45
    },
    {
        "title": "收到令人開心的消息",
        "description": "今天收到一個原本沒有預期的好消息，當下覺得有些驚喜。雖然只是生活中的一件小事，卻讓接下來的心情都變得比較好。",
        "mood": 0.85
    },
    {
        "title": "獨自處理許多事情",
        "description": "今天有不少事情需要自己安排和處理，從確認細節到完成各項工作都花了不少時間。過程中偶爾覺得有些孤單，也希望有人能一起分擔。",
        "mood": -0.35
    },
    {
        "title": "參加課堂活動",
        "description": "今天參加了課堂上的活動，需要和其他同學討論並完成指定任務。剛開始有點緊張，但逐漸進入狀況後，互動也變得比較自然。",
        "mood": 0.40
    },
    {
        "title": "天氣變化影響心情",
        "description": "今天的天氣和前幾天不太一樣，原本安排好的外出計畫也受到影響。大部分時間待在室內，感覺整天的步調有些沉悶。",
        "mood": -0.20
    },
    {
        "title": "晚上整理近期生活",
        "description": "晚上花了一些時間回想最近幾天發生的事情，也重新整理接下來想完成的目標。雖然還有不少事情需要努力，但至少對目前的方向比較清楚。",
        "mood": 0.35
    },
    {
        "title": "和同學討論專題",
        "description": "今天和同學討論了專題的內容，交換彼此對功能和實作方式的想法。討論中有些地方需要重新思考，不過也因此找到幾個值得嘗試的方向。",
        "mood": 0.50
    },
    {
        "title": "發現自己有些焦慮",
        "description": "今天原本沒有發生特別嚴重的事情，但想到接下來的安排時，心裡還是有些不安。明明知道還有時間，卻忍不住一直擔心進度。",
        "mood": -0.55
    },
    {
        "title": "享用喜歡的食物",
        "description": "今天吃到自己喜歡的食物，味道和預期的一樣好。忙碌了一段時間後，這樣簡單的享受也讓我覺得生活還是有不少值得期待的小事。",
        "mood": 0.65
    },
    {
        "title": "長時間使用電腦",
        "description": "今天大部分時間都坐在電腦前處理事情，持續盯著螢幕讓眼睛和身體都有些疲累。雖然完成了一些進度，但也覺得需要好好休息。",
        "mood": -0.30
    },
    {
        "title": "度過平靜的一天",
        "description": "今天的生活沒有太多起伏，照著平常的步調完成該做的事情。沒有特別興奮或低落的時刻，整體來說是一個相當平穩的日子。",
        "mood": 0.10
    }
]


# ========================================
# DAILY EVENT CREATION
# ========================================

def create_daily_events(target_date, daily_mood):
    """Create one to three daily events."""

    event_count = random.randint(1, 3)

    templates = random.sample(
        EVENT_TEMPLATES,
        event_count
    )

    used_hours = set()

    for template in templates:
        hour = random.randint(8, 21)

        while hour in used_hours:
            hour = random.randint(8, 21)

        used_hours.add(hour)

        event_time = datetime.combine(
            target_date,
            time(
                hour,
                random.choice([0, 10, 20, 30, 40, 50])
            )
        )

        mood = (
            template["mood"] * 0.65
            + daily_mood * 0.35
            + random.uniform(-0.12, 0.12)
        )

        emotions = generate_emotions(mood, random.randint(1, 3))

        payload = {
            "event_time": event_time.isoformat(),
            "title": template["title"],
            "description": template["description"],
            "emotions": emotions
        }

        post_record("/daily-events/", payload)


# ========================================
# DAYTIME REVIEW CONTENT
# ========================================

REVIEW_TEMPLATES = [
    "今天整體而言算是充實的一天。雖然中間有些事情需要花時間處理，但大致上都有按照自己的步調完成。希望接下來也能維持這樣的狀態。",
    "今天的心情有一些變化，早上的精神比較普通，到了下午才逐漸進入狀況。回頭看一天的經歷，發現自己的情緒其實會受到不同事件影響。",
    "今天感覺有些疲累，可能是因為最近累積了不少事情。雖然有努力完成該做的工作，但還是希望能留多一點時間休息。",
    "今天有幾個讓我覺得開心的時刻，雖然都是日常生活中的小事，但確實讓心情變得比較輕鬆。",
    "今天的步調稍微有些混亂，有些事情沒有照著原本的安排進行。雖然過程中出現一些壓力，但也提醒自己下次可以提早做好準備。",
    "整體來說，今天沒有太大的情緒起伏。該完成的事情都有處理，生活也維持著平常的節奏。",
    "今天偶爾會想到接下來的安排，心裡有一點期待，也有一點不確定。希望自己能一步一步完成，不要因為擔心結果而忽略當下。",
    "今天和周圍的人有一些互動，過程中感受到被理解的感覺。這些交流讓原本普通的一天多了一些溫暖。",
    "今天發現自己比想像中更容易受到疲勞影響。當精神不太好的時候，即使是平常很簡單的事情也會變得比較難處理。",
    "今天有些事情讓我感到失望，原本期待的結果沒有出現。不過我也知道不可能每件事都照著自己的想法發展。",
    "今天做事情時比較容易分心，腦中一直想著其他尚未處理的事情。希望接下來能重新整理優先順序，讓生活不要那麼緊繃。",
    "今天有一段時間感到相當放鬆，沒有急著完成所有事情，而是讓自己慢下來。這樣的感覺其實很難得。",
    "今天雖然遇到一些小問題，但最後還是找到解決方法。比起結果本身，我更在意自己有沒有從過程中學到東西。",
    "回顧今天，覺得自己有努力面對生活中的各種事情。即使有些地方做得不夠好，也希望不要因此否定整天的付出。",
    "今天的情緒比較複雜，有些時候感到滿足，有些時候又會突然擔心未來。或許這些感受本來就會同時存在，不需要勉強自己只保留其中一種。"
]


# ========================================
# DAYTIME REVIEW CREATION
# ========================================

def create_daytime_review(target_date, daily_mood):
    """Create a daytime review."""

    main_emotion = find_emotion(daily_mood)

    payload = {
        "review_date": target_date.isoformat(),
        "main_emotion_id": get_emotion_id(main_emotion),
        "intensity": random.randint(5, 9),
        "sentiment_score": round(
            max(-1, min(1, daily_mood + random.uniform(-0.12, 0.12))),
            2
        ),
        "notes": random.choice(REVIEW_TEMPLATES)
    }

    post_record("/daytime-reviews/", payload)


# ========================================
# DREAM CONTENT
# ========================================

DREAM_TEMPLATES = [
    {
        "content": "我夢見自己搭乘交通工具前往一個陌生的地方，途中卻突然改變方向。我不知道自己要去哪裡，只能跟著車子繼續前進。",
        "segments": [
            "我搭上一班不熟悉的交通工具，車上的乘客不多。",
            "途中車子突然改變方向，我開始擔心會不會走錯地方。",
            "最後抵達一個陌生的車站，周圍的環境完全沒有印象。"
        ]
    },
    {
        "content": "我夢見自己回到以前熟悉的學校，卻發現教室和走廊都和記憶中不太一樣。我一直想找到自己的教室，卻怎麼走都找不到。",
        "segments": [
            "我走進一間熟悉的學校，周圍有許多學生正在走動。",
            "我拿著課表尋找教室，卻發現每個走廊都通往不同的地方。",
            "最後我停在一間陌生的教室門口，不確定自己是否走對。"
        ]
    },
    {
        "content": "我夢見自己和朋友一起到很遠的地方旅行，沿途看到許多沒有看過的風景。雖然旅程中有些混亂，但整體感覺相當愉快。",
        "segments": [
            "我和幾個朋友一起整理行李，準備搭車出發。",
            "途中看到許多漂亮的風景，大家一邊聊天一邊拍照。",
            "抵達目的地後，我們一起在附近探索，感覺非常開心。"
        ]
    },
    {
        "content": "我夢見自己有一件非常重要的事情需要完成，但不管怎麼努力，進度都沒有增加。我一直擔心時間不夠，最後只能不斷嘗試。",
        "segments": [
            "我坐在桌子前處理一份重要的資料，周圍堆滿了文件。",
            "我發現有些內容一直無法完成，時間卻不斷流逝。",
            "最後我仍然沒有完成任務，心裡感到相當焦急。"
        ]
    },
    {
        "content": "我夢見自己走進一間很大的房子，裡面有許多房間和走廊。我不太清楚自己為什麼會在那裡，只是一直想找到出口。",
        "segments": [
            "我站在一間陌生房子的入口，裡面非常安靜。",
            "我沿著走廊探索，發現每個房間都有不同的擺設。",
            "最後我找到一扇窗戶，從外面看見熟悉的街道。"
        ]
    },
    {
        "content": "我夢見自己在一個熱鬧的地方參加活動，周圍有很多人。我原本很期待這次活動，但後來卻逐漸感到不知所措。",
        "segments": [
            "我走進一個人很多的活動場地，周圍充滿交談聲。",
            "我嘗試和其他人互動，但一時不知道該說些什麼。",
            "最後我走到比較安靜的地方，讓自己休息一下。"
        ]
    },
    {
        "content": "我夢見自己在一片陌生的自然環境中散步，周圍有樹木、草地和一條小路。整個過程很安靜，讓我感到平靜。",
        "segments": [
            "我沿著一條小路慢慢往前走，周圍都是高大的樹木。",
            "途中看到一條清澈的小溪，停下來觀察了一會兒。",
            "最後走到一片開闊的草地，感覺非常放鬆。"
        ]
    },
    {
        "content": "我夢見自己正在尋找一個重要的人，途中經過許多熟悉又陌生的地方。我一直希望能夠找到對方，但始終沒有看見熟悉的身影。",
        "segments": [
            "我在一條街道上尋找一個熟悉的人，周圍有許多行人。",
            "我走進附近的商店和建築物，希望能找到對方。",
            "最後我站在路口等待，心裡有些失落。"
        ]
    },
    {
        "content": "我夢見自己突然獲得一個新的機會，需要在短時間內做出選擇。我既期待接下來的發展，又擔心自己是否真的準備好了。",
        "segments": [
            "我收到一封通知，內容提到一個沒有預料到的機會。",
            "我開始思考不同選擇可能帶來的結果，心情有些複雜。",
            "最後我決定先嘗試看看，對接下來的事情充滿期待。"
        ]
    },
    {
        "content": "我夢見自己在夜晚的城市中行走，街道上只有少數行人。遠處有燈光，但我不知道應該往哪個方向前進。",
        "segments": [
            "我走在一條安靜的街道上，周圍的店家大多已經關門。",
            "我看到遠處有一盞燈，於是朝著那個方向繼續走。",
            "最後來到一個陌生的廣場，周圍安靜得只聽得到風聲。"
        ]
    }
]


# ========================================
# DREAM CREATION
# ========================================

def create_dream(target_date, sleep_record_id):
    """Create a dream linked to a sleep record."""

    template = random.choice(DREAM_TEMPLATES)

    segments = []

    for index, content in enumerate(template["segments"], start=1):
        emotions = generate_emotions(
            random.uniform(-0.65, 0.75),
            random.randint(1, 2)
        )

        is_confirmed = random.random() < 0.65

        segments.append({
            "segment_order": index,
            "ai_content": content,
            "confirmed_content": (
                content if is_confirmed else None
            ),
            "is_confirmed": is_confirmed,
            "emotions": emotions
        })

    payload = {
        "sleep_record_id": sleep_record_id,
        "dream_date": target_date.isoformat(),
        "content": template["content"],
        "segments": segments
    }

    post_record("/dreams/", payload)


# ========================================
# SLEEP CONTENT
# ========================================

SLEEP_NOTES = [
    "睡前使用手機的時間稍微長了一點，入睡時間比預期晚。",
    "今天活動量比較大，晚上很快就有睡意。",
    "睡前心情算平靜，沒有特別多的事情需要思考。",
    "半夜似乎有短暫醒來，但很快又重新入睡。",
    "最近有些事情讓我掛心，躺在床上花了一點時間才睡著。",
    "今天沒有特別的睡眠狀況，整體感覺還算正常。",
    "睡前看了一些影片，原本只打算看一下，結果比預期晚睡。",
    "早上醒來時感覺精神還可以，希望接下來也能維持正常作息。",
    "最近作息稍微不規律，今天希望能提早休息。",
    "夜間睡眠感覺比較完整，早上起床後沒有明顯疲勞感。",
    "睡前一直想著隔天要完成的事情，因此入睡前有些緊繃。",
    "今天身體有些疲累，躺下後很快就睡著了。"
]


# ========================================
# SLEEP RECORD CREATION
# ========================================

def create_sleep_record(target_date):
    """
    Create a sleep record and return its ID.

    Sleep starts on the previous night and ends
    on the target date.
    """

    previous_date = target_date - timedelta(days=1)

    start_hour = random.choice([22, 23])
    start_minute = random.choice([0, 10, 20, 30, 40, 50])

    sleep_start = datetime.combine(
        previous_date,
        time(start_hour, start_minute)
    )

    duration_minutes = random.randint(360, 540)

    sleep_end = sleep_start + timedelta(
        minutes=duration_minutes
    )

    # Ensure the sleep record ends on the target date.
    if sleep_end.date() != target_date:
        sleep_end = datetime.combine(
            target_date,
            time(
                random.randint(5, 8),
                random.choice([0, 10, 20, 30, 40, 50])
            )
        )

    payload = {
        "sleep_start": sleep_start.isoformat(),
        "sleep_end": sleep_end.isoformat(),
        "sleep_quality": random.randint(5, 9),
        "notes": random.choice(SLEEP_NOTES)
    }

    response = post_record(
        "/sleep-records/",
        payload
    )

    return get_response_id(response)


# ========================================
# GET OR CREATE SLEEP RECORD
# ========================================

def get_or_create_sleep_record(target_date, existing):
    """
    Return the sleep record ID for the target date.

    Reuse an existing record whenever possible.
    """

    existing_id = existing["sleep_ids"].get(target_date)

    if existing_id is not None:
        return existing_id

    sleep_record_id = create_sleep_record(target_date)

    existing["sleep_ids"][target_date] = sleep_record_id

    return sleep_record_id


# ========================================
# DREAM SCHEDULE
# ========================================

def should_create_dream(day_index):
    """Generate dreams periodically with some variation."""

    return (
        day_index % 3 == 0
        or random.random() < 0.20
    )


# ========================================
# MAIN GENERATION PROCESS
# ========================================

def generate_sample_data():

    print("=" * 55)
    print("EmotiEcho 模擬資料建立")
    print("=" * 55)

    print(
        f"模擬期間：{START_DATE} ～ {END_DATE}"
    )

    total_days = (
        END_DATE - START_DATE
    ).days + 1

    load_emotions()

    existing = load_existing_dates()

    print("\n開始建立模擬資料...\n")

    success_days = 0
    skipped_event_days = 0
    skipped_review_days = 0
    skipped_dream_days = 0
    skipped_sleep_days = 0

    created_events = 0
    created_reviews = 0
    created_dreams = 0
    created_sleeps = 0

    for day_index in range(total_days):

        target_date = START_DATE + timedelta(
            days=day_index
        )

        daily_mood = get_daily_mood(
            day_index,
            total_days
        )

        print("-" * 55)
        print(
            f"[{day_index + 1}/{total_days}] "
            f"{target_date}"
        )

        try:

            # --------------------------------
            # 1. DAILY EVENTS
            # --------------------------------

            if target_date in existing["events"]:

                print("  日常事件：已有紀錄，跳過")
                skipped_event_days += 1

            else:

                create_daily_events(
                    target_date,
                    daily_mood
                )

                existing["events"].add(target_date)

                print("  日常事件：建立成功")

                created_events += 1

            # --------------------------------
            # 2. DAYTIME REVIEW
            # --------------------------------

            if target_date in existing["reviews"]:

                print("  日間回顧：已有紀錄，跳過")
                skipped_review_days += 1

            else:

                create_daytime_review(
                    target_date,
                    daily_mood
                )

                existing["reviews"].add(target_date)

                print("  日間回顧：建立成功")

                created_reviews += 1

            # --------------------------------
            # 3. SLEEP RECORD
            # --------------------------------

            had_sleep_record = (
                target_date in existing["sleep_ids"]
            )

            sleep_record_id = get_or_create_sleep_record(
                target_date,
                existing
            )

            if had_sleep_record:

                print(
                    f"  睡眠紀錄：已有紀錄，使用 ID {sleep_record_id}"
                )

                skipped_sleep_days += 1

            else:

                print(
                    f"  睡眠紀錄：建立成功，ID {sleep_record_id}"
                )

                created_sleeps += 1

            # --------------------------------
            # 4. DREAM
            # --------------------------------

            if target_date in existing["dreams"]:

                print("  夢境：已有紀錄，跳過")
                skipped_dream_days += 1

            elif should_create_dream(day_index):

                create_dream(
                    target_date,
                    sleep_record_id
                )

                existing["dreams"].add(target_date)

                print(
                    f"  夢境：建立成功（睡眠紀錄 ID：{sleep_record_id}）"
                )

                created_dreams += 1

            else:

                print("  夢境：今日沒有安排夢境紀錄")

            success_days += 1

        except Exception as error:

            print("\n" + "=" * 55)
            print("模擬資料建立中斷")
            print("=" * 55)
            print(error)

            print("\n已成功寫入的資料不會自動刪除。")
            print("修正問題後可以重新執行，程式會跳過已存在的紀錄。")

            return

    # ========================================
    # SUMMARY
    # ========================================

    print("\n")
    print("=" * 55)
    print("模擬資料建立完成")
    print("=" * 55)

    print(f"處理日期：{success_days}/{total_days} 天")

    print("\n本次新增：")
    print(f"日常事件日期：{created_events} 天")
    print(f"日間回顧：{created_reviews} 筆")
    print(f"夢境：{created_dreams} 筆")
    print(f"睡眠紀錄：{created_sleeps} 筆")

    print("\n因已存在而跳過：")
    print(f"日常事件日期：{skipped_event_days} 天")
    print(f"日間回顧：{skipped_review_days} 天")
    print(f"夢境：{skipped_dream_days} 筆")
    print(f"睡眠紀錄：{skipped_sleep_days} 天")

    print("=" * 55)


# ========================================
# ENTRY POINT
# ========================================

if __name__ == "__main__":

    try:

        generate_sample_data()

    except requests.exceptions.ConnectionError:

        print("\n無法連接 EmotiEcho 後端 API。")
        print("請先啟動 FastAPI 伺服器。")

    except requests.exceptions.RequestException as error:

        print("\nAPI 請求發生錯誤：")
        print(error)

    except Exception as error:

        print("\n程式執行發生錯誤：")
        print(error)
