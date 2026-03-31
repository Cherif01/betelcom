import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ScanBadgeComponent } from './scan-badge.component';

describe('ScanBadgeComponent', () => {
  let component: ScanBadgeComponent;
  let fixture: ComponentFixture<ScanBadgeComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ScanBadgeComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ScanBadgeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
