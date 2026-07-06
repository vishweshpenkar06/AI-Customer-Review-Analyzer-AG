// Structured logging middleware for Express

const LOG_LEVELS = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

const currentLevel = LOG_LEVELS[process.env.LOG_LEVEL || 'info'];

function formatLog(level, message, meta = {}) {
  return JSON.stringify({
    timestamp: new Date().toISOString(),
    level,
    message,
    ...meta,
  });
}

export function logger(req, res, next) {
  const start = Date.now();
  
  res.on('finish', () => {
    const duration = Date.now() - start;
    const logData = {
      method: req.method,
      url: req.originalUrl,
      status: res.statusCode,
      duration: `${duration}ms`,
      ip: req.ip,
      userAgent: req.get('user-agent'),
    };

    if (res.statusCode >= 500) {
      console.error(formatLog('error', 'Request failed', logData));
    } else if (res.statusCode >= 400) {
      console.warn(formatLog('warn', 'Client error', logData));
    } else if (currentLevel <= LOG_LEVELS.info) {
      console.log(formatLog('info', 'Request completed', logData));
    }
  });

  next();
}

export function errorLogger(err, req, res, next) {
  console.error(formatLog('error', 'Unhandled error', {
    message: err.message,
    stack: err.stack,
    method: req.method,
    url: req.originalUrl,
  }));
  
  next(err);
}

export function log(level, message, meta = {}) {
  if (LOG_LEVELS[level] >= currentLevel) {
    console.log(formatLog(level, message, meta));
  }
}
