import { Component, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { RoomService } from '../../core/room.service';

@Component({
  selector: 'app-final',
  templateUrl: './final.html',
  styleUrl: './final.scss'
})
export class Final {
  private readonly router = inject(Router);
  private readonly rooms = inject(RoomService);

  protected readonly final = computed(() => this.rooms.room()!.final!);
  protected readonly losers = computed(() => {
    const { ranking, loserIds } = this.final();
    return ranking.filter((p) => loserIds.includes(p.id)).map((p) => p.nickname);
  });

  protected async home(): Promise<void> {
    await this.rooms.leave().catch(() => undefined);
    await this.router.navigate(['/']);
  }
}
