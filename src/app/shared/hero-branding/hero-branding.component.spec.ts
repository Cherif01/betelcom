import { ComponentFixture, TestBed } from '@angular/core/testing';

import { HeroBrandingComponent } from './hero-branding.component';

describe('HeroBrandingComponent', () => {
  let component: HeroBrandingComponent;
  let fixture: ComponentFixture<HeroBrandingComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HeroBrandingComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(HeroBrandingComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
