"""Conservative process-local request limits shared across concurrent callers."""

from collections import deque
from dataclasses import dataclass
from time import monotonic

from .contracts import GeminiSettings, RateLimited


@dataclass
class Usage:
    attempts: int = 0
    retries: int = 0
    input_tokens: int = 0
    output_tokens: int = 0
    thinking_tokens: int = 0
    total_tokens: int = 0
    metered_responses: int = 0

    def record(self, metadata):
        if metadata is None or metadata.total_token_count is None:
            return
        self.metered_responses += 1
        self.input_tokens += metadata.prompt_token_count or 0
        self.output_tokens += metadata.candidates_token_count or 0
        self.thinking_tokens += metadata.thoughts_token_count or 0
        self.total_tokens += metadata.total_token_count


class Budget:
    """One planner per event loop. Admission is synchronous, including retries."""

    def __init__(self, settings: GeminiSettings):
        self.minute = settings.rpm
        self.day = settings.daily_limit
        self.times = deque()
        self.pause_until = 0.0

    def check(self):
        now = monotonic()
        while self.times and self.times[0] <= now - 86400:
            self.times.popleft()
        if (now < self.pause_until or len(self.times) >= self.day or
                (len(self.times) >= self.minute and self.times[-self.minute] > now - 60)):
            raise RateLimited("rate_limited")
        return now

    def admit(self):
        self.times.append(self.check())

    def pause(self):
        self.pause_until = monotonic() + 60
