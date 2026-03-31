import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ScanPresenceComponent } from './scan-presence.component';

describe('ScanPresenceComponent', () => {
  let component: ScanPresenceComponent;
  let fixture: ComponentFixture<ScanPresenceComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ScanPresenceComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ScanPresenceComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
