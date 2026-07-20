// Briefing Scheduler — Automated daily/weekly executive briefings
// Uses browser notifications + localStorage for scheduling

class BriefingScheduler {
  constructor() {
    this.STORAGE_KEY = 'reviewiq_briefing_schedule';
    this.LAST_RUN_KEY = 'reviewiq_briefing_last_run';
    this.BRIEFINGS_KEY = 'reviewiq_briefings';
    this.checkInterval = null;
  }

  // Get current schedule
  getSchedule() {
    try {
      return JSON.parse(localStorage.getItem(this.STORAGE_KEY)) || {
        enabled: false,
        frequency: 'daily', // daily, weekly, none
        time: '09:00', // HH:MM
        day: 1, // 0=Sun, 1=Mon, etc. (for weekly)
        lastRun: null,
        briefings: [],
      };
    } catch {
      return { enabled: false, frequency: 'none', time: '09:00', day: 1, lastRun: null, briefings: [] };
    }
  }

  // Save schedule
  saveSchedule(schedule) {
    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(schedule));
  }

  // Update schedule
  updateSchedule(updates) {
    const schedule = this.getSchedule();
    this.saveSchedule({ ...schedule, ...updates });
    this.setupCheck();
    return schedule;
  }

  // Check if it's time to run
  shouldRun() {
    const schedule = this.getSchedule();
    if (!schedule.enabled || schedule.frequency === 'none') return false;

    const now = new Date();
    const [hours, minutes] = schedule.time.split(':').map(Number);
    const lastRun = schedule.lastRun ? new Date(schedule.lastRun) : null;

    // Check if already ran today
    if (lastRun) {
      const lastRunDate = lastRun.toDateString();
      const today = now.toDateString();
      if (lastRunDate === today && schedule.frequency === 'daily') return false;
      
      // For weekly, check if ran this week
      if (schedule.frequency === 'weekly') {
        const daysDiff = Math.floor((now - lastRun) / (7 * 24 * 60 * 60 * 1000));
        if (daysDiff < 1) return false;
        if (now.getDay() !== schedule.day) return false;
      }
    }

    // Check if current time matches scheduled time (within 5 min window)
    const currentMinutes = now.getHours() * 60 + now.getMinutes();
    const scheduledMinutes = hours * 60 + minutes;
    const diff = Math.abs(currentMinutes - scheduledMinutes);

    return diff <= 5;
  }

  // Generate briefing
  async generateBriefing(stats, reviews) {
    const briefing = {
      id: Date.now().toString(),
      timestamp: new Date().toISOString(),
      stats: {
        total: stats?.total || 0,
        avgScore: stats?.avgScore || 0,
        positive: stats?.positive || 0,
        negative: stats?.negative || 0,
        topThemes: stats?.topThemes?.slice(0, 5) || [],
      },
      summary: this.generateSummary(stats),
      reviewCount: reviews?.length || 0,
    };

    // Store briefing
    const briefings = this.getBriefings();
    briefings.unshift(briefing);
    // Keep last 30 briefings
    if (briefings.length > 30) briefings.pop();

    const schedule = this.getSchedule();
    schedule.briefings = briefings;
    schedule.lastRun = new Date().toISOString();
    this.saveSchedule(schedule);

    return briefing;
  }

  // Generate summary text
  generateSummary(stats) {
    if (!stats || !stats.total) return 'No review data available yet.';
    
    const health = stats.avgScore >= 70 ? 'Healthy' : stats.avgScore >= 40 ? 'Needs Attention' : 'Critical';
    const trend = stats.positive > stats.negative ? 'positive' : stats.negative > stats.positive ? 'negative' : 'mixed';
    
    let summary = `Overall health: ${health} (${stats.avgScore}/100). `;
    summary += `Sentiment is ${trend} with ${stats.positive} positive and ${stats.negative} negative reviews. `;
    
    if (stats.topThemes?.length) {
      summary += `Top themes: ${stats.topThemes.slice(0, 3).map(t => t.name).join(', ')}.`;
    }
    
    return summary;
  }

  // Get all briefings
  getBriefings() {
    const schedule = this.getSchedule();
    return schedule.briefings || [];
  }

  // Get latest briefing
  getLatestBriefing() {
    const briefings = this.getBriefings();
    return briefings[0] || null;
  }

  // Clear old briefings
  clearOlderThan(days = 30) {
    const schedule = this.getSchedule();
    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
    schedule.briefings = (schedule.briefings || []).filter(b => 
      new Date(b.timestamp).getTime() > cutoff
    );
    this.saveSchedule(schedule);
  }

  // Request notification permission
  async requestPermission() {
    if (!('Notification' in window)) return false;
    
    if (Notification.permission === 'granted') return true;
    if (Notification.permission === 'denied') return false;
    
    const result = await Notification.requestPermission();
    return result === 'granted';
  }

  // Send notification
  sendNotification(briefing) {
    if (Notification.permission !== 'granted') return;
    
    const title = 'ReviewIQ Daily Briefing';
    const body = briefing.summary || 'Your daily review briefing is ready.';
    const icon = '/favicon.ico';
    
    new Notification(title, { body, icon, tag: 'reviewiq-briefing' });
  }

  // Setup periodic check
  setupCheck() {
    if (this.checkInterval) clearInterval(this.checkInterval);
    
    const schedule = this.getSchedule();
    if (!schedule.enabled) return;
    
    // Check every minute
    this.checkInterval = setInterval(() => {
      if (this.shouldRun()) {
        this.onScheduledRun?.();
      }
    }, 60000);
  }

  // Start scheduler
  start(onRun) {
    this.onScheduledRun = onRun;
    this.setupCheck();
    this.requestPermission();
  }

  // Stop scheduler
  stop() {
    if (this.checkInterval) {
      clearInterval(this.checkInterval);
      this.checkInterval = null;
    }
  }

  // Get next run time
  getNextRun() {
    const schedule = this.getSchedule();
    if (!schedule.enabled) return null;
    
    const now = new Date();
    const [hours, minutes] = schedule.time.split(':').map(Number);
    const next = new Date(now);
    next.setHours(hours, minutes, 0, 0);
    
    if (next <= now) {
      if (schedule.frequency === 'daily') {
        next.setDate(next.getDate() + 1);
      } else if (schedule.frequency === 'weekly') {
        const daysUntil = (schedule.day - now.getDay() + 7) % 7 || 7;
        next.setDate(next.getDate() + daysUntil);
      }
    }
    
    return next;
  }
}

export const briefingScheduler = new BriefingScheduler();
export default briefingScheduler;
