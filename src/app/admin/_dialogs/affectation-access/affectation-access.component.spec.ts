import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AffectationAccessComponent } from './affectation-access.component';

describe('AffectationAccessComponent', () => {
  let component: AffectationAccessComponent;
  let fixture: ComponentFixture<AffectationAccessComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AffectationAccessComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AffectationAccessComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
