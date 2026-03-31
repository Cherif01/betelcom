import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ControlePresenceComponent } from './controle-presence.component';

describe('ControlePresenceComponent', () => {
  let component: ControlePresenceComponent;
  let fixture: ComponentFixture<ControlePresenceComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ControlePresenceComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ControlePresenceComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
