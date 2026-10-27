/**
 * CloudClass Audit Logging Module
 * Reference: PRD.md §6.7, Rules.md §4.14, Architecture.md §6
 */

export interface CreateAuditLogParams {
  actorId: string | null;
  action: string;
  targetType: string;
  targetId: string;
  details?: Record<string, unknown>;
}

export interface AuditLogQueryService {
  recordAudit(params: CreateAuditLogParams): Promise<void>;
}

export class InMemoryAuditLogger implements AuditLogQueryService {
  private logs: Array<CreateAuditLogParams & { id: number; createdAt: string }> = [];
  private currentId = 1;

  async recordAudit(params: CreateAuditLogParams): Promise<void> {
    const entry = {
      ...params,
      id: this.currentId++,
      createdAt: new Date().toISOString(),
    };
    this.logs.unshift(entry);
    // In production, structured JSON logging to CloudWatch per Architecture.md §11
    console.info(
      JSON.stringify({
        level: 'INFO',
        type: 'AUDIT',
        actorId: params.actorId,
        action: params.action,
        targetType: params.targetType,
        targetId: params.targetId,
        timestamp: entry.createdAt,
      })
    );
  }

  getLogs() {
    return [...this.logs];
  }
}
